const {
  PRESET_GROUPS,
  normalizeConfig,
  ruleMatchesUrl,
  cleanUrl,
  getPresetParamCount,
  buildDnrRules
} = globalThis.PureUrlRules;

const ruleCountTag = document.getElementById('rule-count-tag');
const toggleWrap = document.getElementById('toggle-wrap');
const toggleText = document.getElementById('toggle-text');
const masterToggle = document.getElementById('master-toggle');

const siteHostEl = document.getElementById('site-host');
const siteStatusEl = document.getElementById('site-status');
const whitelistBtn = document.getElementById('whitelist-btn');
const paramsHintEl = document.getElementById('params-hint');
const paramsChipsEl = document.getElementById('params-chips');
const cleanTabBtn = document.getElementById('clean-tab-btn');
const copyCleanBtn = document.getElementById('copy-clean-btn');

const presetsCountEl = document.getElementById('presets-count');
const presetsGridEl = document.getElementById('presets-grid');
const optionsBtn = document.getElementById('options-btn');

let currentConfig = normalizeConfig(null);
let activeTab = null;
let lastCleanResult = null;
let copyTimer = null;

function sendBg(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ status: 'error', error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { status: 'error' });
    });
  });
}

async function applyBgMutation(message) {
  const resp = await sendBg(message);
  if (resp.status === 'ok' && resp.config) {
    currentConfig = resp.config;
    renderAll();
  }
  return resp;
}

function getCustomSiteParams(urlObj, hostname, config) {
  const params = new Set();
  for (const r of config.customRules) {
    if (r.enabled && ruleMatchesUrl(r, hostname, urlObj, { requireDomains: true })) {
      for (const p of r.params) params.add(p);
    }
  }
  return params;
}

function renderHeader(config) {
  const activeCount = buildDnrRules(config).length;
  masterToggle.checked = config.enabled;
  toggleWrap.classList.toggle('active', config.enabled);
  toggleText.textContent = config.enabled ? '已启用' : '已暂停';
  ruleCountTag.textContent = config.enabled ? `${activeCount} 条规则` : '已暂停';
}

function renderUnsupportedSite() {
  lastCleanResult = null;
  siteHostEl.textContent = '非普通网页';
  siteStatusEl.textContent = '仅支持 http / https 页面';
  siteStatusEl.className = 'site-status';
  whitelistBtn.disabled = true;
  whitelistBtn.textContent = '放行此站点';
  whitelistBtn.classList.remove('is-whitelisted');
  paramsHintEl.textContent = '';
  cleanTabBtn.disabled = true;
  cleanTabBtn.textContent = '立即净化此页';
  copyCleanBtn.disabled = true;

  const note = document.createElement('div');
  note.className = 'params-clean-note';
  note.textContent = '打开任意网页即可查看并一键屏蔽其追踪参数。';
  paramsChipsEl.appendChild(note);
}

function renderParamChips(urlObj, hostname, tabUrl, customSiteParams, removedMap) {
  const allParams = [...urlObj.searchParams.entries()];
  if (allParams.length === 0) {
    paramsHintEl.textContent = '';
    const note = document.createElement('div');
    note.className = 'params-clean-note';
    note.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
    const text = document.createElement('span');
    text.textContent = '当前链接很干净，无多余查询参数';
    note.appendChild(text);
    paramsChipsEl.appendChild(note);
    return;
  }

  paramsHintEl.textContent = '点击参数可加入/移出本站规则';
  for (const [key, val] of allParams) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'param-chip';

    const isCustom = customSiteParams.has(key);
    const matchedRule = removedMap.get(key);
    let prefix = '+';

    if (isCustom) {
      chip.classList.add('matched-custom');
      prefix = '×';
      chip.title = `${key}=${val}\n已加入 ${hostname} 自定义过滤，点击取消`;
    } else if (matchedRule) {
      chip.classList.add('matched-preset');
      prefix = '✓';
      chip.title = `${key}=${val}\n命中规则：${matchedRule}（点击可添加至本站自定义规则）`;
    } else {
      chip.title = `${key}=${val}\n点击将 "${key}" 加入 ${hostname} 过滤规则`;
    }

    const keySpan = document.createElement('span');
    keySpan.className = 'param-chip-key';
    keySpan.textContent = `${prefix} ${key}`;
    chip.appendChild(keySpan);

    if (val) {
      const valSpan = document.createElement('span');
      valSpan.className = 'param-chip-val';
      valSpan.textContent = `=${val}`;
      chip.appendChild(valSpan);
    }

    chip.addEventListener('click', () => {
      applyBgMutation({ action: 'toggleQuickSiteParam', hostname, url: tabUrl, param: key });
    });

    paramsChipsEl.appendChild(chip);
  }
}

function renderSiteSection(config, tab) {
  paramsChipsEl.innerHTML = '';

  const isHttp = Boolean(tab && tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://')));
  if (!isHttp) {
    renderUnsupportedSite();
    return;
  }

  const urlObj = new URL(tab.url);
  const res = cleanUrl(tab.url, config);
  const forcePreview = config.enabled ? res : cleanUrl(tab.url, config, { ignoreGlobalToggle: true });
  lastCleanResult = res;

  const { hostname, whitelisted } = res;
  siteHostEl.textContent = hostname;
  siteHostEl.title = tab.url;

  whitelistBtn.disabled = false;
  whitelistBtn.textContent = whitelisted ? '移出白名单' : '放行此站点';
  whitelistBtn.classList.toggle('is-whitelisted', whitelisted);

  if (whitelisted) {
    siteStatusEl.textContent = '当前站点在白名单中（跳过自动净化）';
    siteStatusEl.className = 'site-status whitelisted';
  } else if (!config.enabled) {
    siteStatusEl.textContent = '全局净化已暂停';
    siteStatusEl.className = 'site-status';
  } else if (res.changed) {
    siteStatusEl.textContent = `检测到 ${res.removedParams.length} 个可清理参数`;
    siteStatusEl.className = 'site-status protected';
  } else {
    siteStatusEl.textContent = '受保护 · 自动拦截追踪参数';
    siteStatusEl.className = 'site-status protected';
  }

  const customSiteParams = getCustomSiteParams(urlObj, hostname, config);
  const removedMap = new Map(res.removedParams.map((p) => [p.key, p.ruleName]));
  renderParamChips(urlObj, hostname, tab.url, customSiteParams, removedMap);

  const canClean = forcePreview.ok && forcePreview.changed;
  cleanTabBtn.disabled = !canClean;
  cleanTabBtn.textContent = canClean ? `立即净化 (-${forcePreview.removedParams.length})` : '当前页已干净';
  copyCleanBtn.disabled = false;
}

function renderPresets(config) {
  const disabledSet = new Set(config.disabledPresets);
  presetsCountEl.textContent = `${PRESET_GROUPS.length - disabledSet.size}/${PRESET_GROUPS.length} 已启用`;
  presetsGridEl.innerHTML = '';

  for (const group of PRESET_GROUPS) {
    const isActive = !disabledSet.has(group.id);
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `preset-item${isActive ? ' active' : ''}`;
    item.title = `${group.description}\n${group.keepNote}`;

    const left = document.createElement('span');
    left.className = 'preset-item-left';

    const nameEl = document.createElement('span');
    nameEl.className = 'preset-name';
    nameEl.textContent = group.name;

    const subEl = document.createElement('span');
    subEl.className = 'preset-sub';
    subEl.textContent = `${group.badge} · ${getPresetParamCount(group)} 参`;

    left.append(nameEl, subEl);

    const dot = document.createElement('span');
    dot.className = 'preset-dot';

    item.append(left, dot);
    item.addEventListener('click', () => {
      applyBgMutation({ action: 'togglePreset', presetId: group.id, enabled: !isActive });
    });

    presetsGridEl.appendChild(item);
  }
}

function renderAll() {
  renderHeader(currentConfig);
  renderSiteSection(currentConfig, activeTab);
  renderPresets(currentConfig);
}

masterToggle.addEventListener('change', () => {
  applyBgMutation({ action: 'setEnabled', enabled: masterToggle.checked });
});

whitelistBtn.addEventListener('click', () => {
  if (!lastCleanResult || !lastCleanResult.hostname) return;
  applyBgMutation({ action: 'toggleWhitelist', domain: lastCleanResult.hostname });
});

cleanTabBtn.addEventListener('click', async () => {
  if (!activeTab || !activeTab.id || !activeTab.url) return;
  const resp = await sendBg({
    action: 'cleanCurrentTab',
    tabId: activeTab.id,
    url: activeTab.url
  });
  if (resp.status === 'ok' && resp.changed && resp.cleanedUrl) {
    activeTab = { ...activeTab, url: resp.cleanedUrl };
    renderAll();
  }
});

copyCleanBtn.addEventListener('click', async () => {
  if (!activeTab || !activeTab.url) return;
  const preview = cleanUrl(activeTab.url, currentConfig, { ignoreGlobalToggle: true });
  const text = preview.ok ? preview.cleanedUrl : activeTab.url;
  try {
    await navigator.clipboard.writeText(text);
    copyCleanBtn.classList.add('copied');
    copyCleanBtn.textContent = preview.changed ? `已复制 (-${preview.removedParams.length}) ✓` : '已复制 ✓';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyCleanBtn.classList.remove('copied');
      copyCleanBtn.textContent = '复制干净链接';
    }, 1500);
  } catch (_) {
    copyCleanBtn.textContent = '复制失败';
  }
});

optionsBtn.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.pureUrlConfig) {
    currentConfig = normalizeConfig(changes.pureUrlConfig.newValue);
    renderAll();
  }
});

document.addEventListener('DOMContentLoaded', async () => {
  const [tabs, cfgResp] = await Promise.all([
    chrome.tabs.query({ active: true, currentWindow: true }),
    sendBg({ action: 'getConfig' })
  ]);
  activeTab = tabs && tabs[0] ? tabs[0] : null;
  if (cfgResp.status === 'ok' && cfgResp.config) {
    currentConfig = cfgResp.config;
  }
  renderAll();
});
