const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const rules = require('../rules');
const { createHash, webcrypto } = require('node:crypto');
require('../clearurls');
const { cleanUrl, buildDnrRules, normalizeConfig } = rules;

test('UTM 前缀、重复参数、编码参数和片段', () => {
  const raw = 'https://test.cn/?a=b%20c&flag&utm_new=1&UTM_TEST=2&%75tm_new=3&k=~#?utm_source=4';
  const result = cleanUrl(raw);
  assert.equal(result.cleanedUrl, 'https://test.cn/?a=b%20c&flag&k=~#?utm_source=4');
  assert.equal(result.removedParams.length, 3);
  assert.equal(cleanUrl(result.cleanedUrl).changed, false);
  for (const config of [{ enabled: false }, { disabledPresets: ['global_utm'] }, { whitelistDomains: ['test.cn'] }]) {
    assert.equal(cleanUrl(raw, config).cleanedUrl, raw);
  }
  assert.ok(buildDnrRules()[0].action.redirect.transform.queryTransform.removeParams.includes('utm_creative_format'));
});

test('JS 和 Chrome 路径匹配一致，查询串不能伪装成路径', () => {
  const compiled = buildDnrRules();
  for (const [url, key, match] of [
    ['https://x.com/search?q=/status/123&t=2', 't', false],
    ['https://x.com/a/status/1?t=2', 't', true],
    ['https://x.com/a/STATUS/1?t=2', 't', false],
    ['https://www.google.com/search?q=test&ved=2', 'ved', true],
    ['https://www.google.com/other/search?ved=2', 'ved', false]
  ]) {
    const rule = compiled.find(r => r.condition.regexFilter &&
      r.action.redirect.transform.queryTransform.removeParams.includes(key));
    assert.equal(rule.condition.isUrlFilterCaseSensitive, true);
    assert.equal(new RegExp(rule.condition.regexFilter).test(url), match);
    assert.equal(cleanUrl(url).changed, match);
  }
});

test('中文域名转换，非法域名拒绝，显式全局规则可用', () => {
  const config = domains => ({ customRules: [{ domains, params: ['id'] }] });
  assert.equal(cleanUrl('https://中文.cn/?id=1', config(['中文.cn'])).changed, true);
  assert.equal(cleanUrl('https://example.org/?id=1', config(['中文.cn'])).changed, false);
  assert.equal(cleanUrl('https://example.org/?id=1', config([])).changed, true);
  for (const bad of [['bad domain'], ['a..b'], [''], ',', null, ['ok.com', '@']]) {
    assert.throws(() => normalizeConfig(config(bad)), /域名/);
  }
});

function background(config = {}) {
  const state = { config: normalizeConfig(config), active: buildDnrRules(config), scripts: [] };
  const event = { addListener() {} };
  const chrome = {
    storage: { local: {
      get: async () => ({ pureUrlConfig: structuredClone(state.config), clearUrlsStatus: state.status }),
      set: async data => {
        if (state.failWrite) throw Error('storage');
        if (data.pureUrlConfig) state.config = data.pureUrlConfig;
        if (data.pureUrlLegacyBackup) state.backup = data.pureUrlLegacyBackup;
        if (data.clearUrlsStatus) state.status = data.clearUrlsStatus;
      }
    } },
    action: new Proxy({}, { get: () => async () => {} }),
    declarativeNetRequest: {
      getDynamicRules: async () => structuredClone(state.active),
      updateDynamicRules: async ({ addRules }) => {
        if (state.failDnr) throw Error('dnr');
        state.active = structuredClone(addRules);
      }
    },
    runtime: { onInstalled: event, onStartup: event, onMessage: {
      addListener: listener => {
        state.send = (action, data) => new Promise(resolve => listener({ action, ...data }, {}, resolve));
      }
    } },
    alarms: { onAlarm: event },
    webNavigation: { onCommitted: event, onHistoryStateUpdated: event },
    scripting: { executeScript: async script => state.scripts.push(script) }
  };
  const context = { chrome, ClearUrlsImport, TextDecoder, AbortSignal, crypto: webcrypto,
    fetch: (...args) => state.fetch(...args), PureUrlRules: rules, importScripts() {}, structuredClone, URL,
    history: { state: { page: 1 }, replaceState(...args) { state.replaced = args; } }, location: {} };
  vm.runInNewContext(readFileSync(require.resolve('../background'), 'utf8'), context);
  state.refresh = context.refreshSource;
  state.navigate = context.cleanNavigation;
  state.location = context.location;
  state.toggle = param => state.send('toggleQuickSiteParam', { hostname: 'a.example.org', param });
  return state;
}

test('并发点击不丢参数，旧设置页不能覆盖更新', async () => {
  const bg = background();
  const baseConfig = bg.config;
  await Promise.all([bg.toggle('a'), bg.toggle('b')]);
  assert.equal(bg.config.customRules[0].params.join(','), 'a,b');
  const result = await bg.send('saveConfig', { baseConfig, config: baseConfig });
  assert.equal(result.status, 'error');
  assert.equal(bg.config.customRules.length, 1);
});

test('网络更新失败不发布，写入失败回滚，检测同数量规则漂移', async () => {
  const bg = background();
  const original = structuredClone(bg.active);
  for (const flag of ['failDnr', 'failWrite']) {
    bg[flag] = true;
    assert.equal((await bg.send('setEnabled', { enabled: false })).status, 'error');
    assert.equal(bg.config.enabled, true);
    assert.deepEqual(bg.active, original);
    bg[flag] = false;
  }
  bg.active[0].priority++;
  assert.equal((await bg.send('getConfig')).outOfSync, true);
  assert.equal((await bg.toggle('a')).status, 'ok');
  assert.equal((await bg.send('getConfig')).outOfSync, false);
});

test('快捷添加保留暂停规则，继承的白名单不能误切换', async () => {
  const bg = background({ whitelistDomains: ['example.org'], customRules: [
    { domains: ['a.example.org'], enabled: false, params: ['a', 'b'] }
  ] });
  await bg.toggle('a');
  assert.equal(bg.config.customRules[0].params.join(','), 'a');
  assert.equal(bg.config.customRules[1].enabled, false);
  assert.equal((await bg.send('toggleWhitelist', { domain: 'a.example.org' })).status, 'error');
});

test('导航只处理顶层，忽略过期事件，保留状态且无重复注入', async () => {
  const bg = background();
  const event = { tabId: 2, frameId: 0, documentId: 'doc', url: 'https://a.example.org/?utm_new=2' };
  await bg.navigate({ ...event, frameId: 1 });
  await bg.navigate(event);
  const [{ func, args, target }] = bg.scripts;
  assert.equal(target.documentIds[0], 'doc');
  func(...args);
  assert.equal(bg.replaced, undefined);
  bg.location.href = event.url;
  func(...args);
  assert.deepEqual(bg.replaced, [{ page: 1 }, '', 'https://a.example.org/']);
  await bg.navigate({ ...event, url: args[1] });
  assert.equal(bg.scripts.length, 1);
});

const provider = {
  urlPattern: String.raw`^https?:\/\/(?:[a-z0-9-]+\.)*?example\.org`,
  rules: ['track', 'prefix.*', 'track']
};

test('ClearURLs 仅转换字面参数，不放宽例外或域名范围', () => {
  const { rules: clearUrls } = ClearUrlsImport.convert({ providers: {
    simple: provider, global: { ...provider, urlPattern: '.*' },
    except: { ...provider, exceptions: ['private'] },
    redirect: { ...provider, redirections: ['url'] }
  } });
  assert.deepEqual(clearUrls, [{ domains: ['example.org'], params: ['track'] }]);
  const url = 'https://a.example.org/?track=1&prefix_a=2';
  assert.equal(cleanUrl(url, { clearUrls }).cleanedUrl, 'https://a.example.org/?prefix_a=2');
  assert.equal(cleanUrl(url, { clearUrls, whitelistDomains: ['example.org'] }).changed, false);
  assert.equal(cleanUrl('https://other.org/?track=1', { clearUrls }).changed, false);
  assert.throws(() => ClearUrlsImport.convert({ providers: {} }), /没有可转换/);
});

function mockSource(bg, invalid = false) {
  const body = JSON.stringify({ providers: { example: provider } });
  const hash = createHash('sha256').update(body).digest('hex');
  bg.fetch = async (url, options) => {
    assert.equal(options.credentials, 'omit');
    assert.equal(new URL(url).origin, 'https://rules2.clearurls.xyz');
    return new Response(url.endsWith('.hash') ? invalid ? 'bad' : hash : body);
  };
}

test('自动更新校验、启动去重、断网和校验失败保留已生效规则', async () => {
  const bg = background();
  mockSource(bg);
  await bg.refresh('startup');
  assert.equal(bg.config.clearUrls.length, 1);
  const previous = structuredClone(bg.active);
  assert.ok(previous.some(rule => rule.action.redirect.transform.queryTransform.removeParams.includes('track')));
  bg.fetch = () => { throw Error('offline'); };
  await bg.refresh('startup');
  await assert.rejects(bg.refresh('alarm'), /offline/);
  mockSource(bg, true);
  await assert.rejects(bg.refresh('manual'), /SHA-256/);
  assert.deepEqual(bg.active, previous);
  assert.equal(bg.config.clearUrls.length, 1);
});

test('更新期间修改配置不会丢失，关闭后台更新后不再联网', async () => {
  const bg = background();
  mockSource(bg);
  const fetch = bg.fetch;
  let release;
  const barrier = new Promise(resolve => { release = resolve; });
  let started;
  const ready = new Promise(resolve => { started = resolve; });
  bg.fetch = async (...args) => {
    started();
    await barrier;
    return fetch(...args);
  };
  const pending = bg.refresh('alarm');
  await ready;
  await bg.toggle('a');
  release();
  await pending;
  assert.equal(bg.config.customRules[0].params[0], 'a');
  assert.equal(bg.config.clearUrls.length, 1);
  bg.config.autoUpdate = false;
  bg.fetch = () => assert.fail('自动更新已关闭');
  await bg.refresh('alarm');
});

test('父级自定义规则和 ClearURLs 不会重新引入子域名已接管的预设参数', () => {
  const parent = { domains: ['youtube.com'], params: ['extra'] };
  const child = { domains: ['a.youtube.com'], params: ['foo'], overridePresetIds: ['youtube'] };
  for (const customRules of [[parent, child], [child, parent]]) {
    const config = { customRules, clearUrls: [{ domains: ['youtube.com'], params: ['track'] }] };
    const url = 'https://a.youtube.com/?si=x&extra=y&foo=z&track=1&utm_source=2';
    assert.equal(cleanUrl(url, config).cleanedUrl, 'https://a.youtube.com/?si=x');
    const applicable = buildDnrRules(config).filter(rule =>
      !rule.condition.requestDomains || rule.condition.requestDomains.some(d => rules.domainMatches('a.youtube.com', d))
    ).sort((a, b) => b.priority - a.priority);
    const remove = applicable[0].action.redirect.transform.queryTransform.removeParams;
    assert.ok(!remove.includes('si'));
    for (const key of ['foo', 'extra', 'track', 'utm_source']) assert.ok(remove.includes(key));
  }
});

test('弹窗操作不会改写父域、多域名、路径或预设接管规则', async () => {
  const bg = background({ customRules: [
    { domains: ['example.org'], params: ['key'] },
    { domains: ['a.example.org', 'b.example.org'], params: ['key'] },
    { domains: ['a.example.org'], pathFilter: '/test', params: ['key'] },
    { domains: ['a.example.org'], presetImported: true, params: ['key'] }
  ] });
  const original = structuredClone(bg.config);
  await bg.toggle('key');
  assert.equal(bg.config.customRules.length, 5);
  await bg.toggle('key');
  assert.deepEqual(bg.config, original);
  assert.equal((await bg.toggle('key=value')).status, 'error');
});

test('旧配置中的无效域名保留备份，不能阻塞升级或变成全局规则', async () => {
  const bg = background();
  bg.config = {
    enabled: true, whitelistDomains: ['bad..domain', 'keep.org'],
    customRules: [
      { domains: ['bad..domain'], params: ['id'] },
      { domains: ['example.org'], params: ['ok'] },
      { domains: [], params: ['global'] }
    ]
  };
  const result = await bg.send('setEnabled', { enabled: true });
  assert.equal(result.status, 'ok');
  assert.equal(bg.backup.customRules.length, 3);
  assert.equal(bg.config.whitelistDomains.join(','), 'keep.org');
  assert.equal(cleanUrl('https://example.org/?ok=x&id=y&global=z', bg.config).cleanedUrl, 'https://example.org/?id=y');
});
