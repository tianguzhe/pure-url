importScripts('rules.js', 'clearurls.js');

const {
  normalizeConfig,
  normalizeDomain,
  normalizeDomainList,
  normalizeParamList,
  isQuickSiteRule,
  buildDnrRules,
  cleanUrl
} = globalThis.PureUrlRules;

const STORAGE_KEY = 'pureUrlConfig';
const MENU_COPY_LINK = 'pure-url-copy-link';
const MENU_COPY_PAGE = 'pure-url-copy-page';

let syncQueue = Promise.resolve();

function isHttpUrl(url) {
  return typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'));
}

async function loadConfig() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const raw = stored[STORAGE_KEY];
  // 1.0 允许连续的点和首尾连字符。隔离无法迁移的条目，避免空域名变为全局规则。
  if (raw && raw.clearUrls === undefined && Array.isArray(raw.customRules)) {
    const whitelistDomains = normalizeDomainList(raw.whitelistDomains);
    const customRules = raw.customRules.filter(rule => Array.isArray(rule?.domains) &&
      rule.domains.every(domain => normalizeDomain(domain)));
    if (customRules.length !== raw.customRules.length ||
        whitelistDomains.length !== raw.whitelistDomains?.length) {
      await chrome.storage.local.set({ pureUrlLegacyBackup: raw });
      console.warn('Legacy config contained an invalid domain and was backed up to pureUrlLegacyBackup');
      return normalizeConfig({ ...raw, whitelistDomains, customRules });
    }
  }
  return normalizeConfig(raw);
}

async function syncBadge(config, activeRuleCount) {
  if (chrome.declarativeNetRequest.setExtensionActionOptions) {
    await chrome.declarativeNetRequest
      .setExtensionActionOptions({ displayActionCountAsBadgeText: config.enabled })
      .catch(() => {});
  }

  const badgeText = config.enabled ? '' : 'OFF';
  const badgeColor = config.enabled ? '#0f766e' : '#64748b';
  const title = config.enabled
    ? `PureURL · URL Cleaner (Enabled · ${activeRuleCount} active rules)`
    : 'PureURL · URL Cleaner (Paused)';

  await chrome.action.setBadgeText({ text: badgeText });
  await chrome.action.setBadgeBackgroundColor({ color: badgeColor });
  if (chrome.action.setBadgeTextColor) {
    await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  }
  await chrome.action.setTitle({ title });
}

function enqueue(run) {
  const next = syncQueue.then(run);
  syncQueue = next.catch(() => {});
  return next;
}

let compiled;
function compile(config) {
  const key = JSON.stringify(config);
  if (compiled?.key !== key) compiled = { key, rules: buildDnrRules(config) };
  return compiled.rules;
}

// Chrome 返回的字段顺序和集合顺序可能变化。
function ruleSignature(rules) {
  return JSON.stringify(rules, (_, value) => {
    if (Array.isArray(value)) {
      return [...value].sort((a, b) => typeof a === 'string' ? a.localeCompare(b) : a.id - b.id);
    }
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
    }
    return value;
  });
}

async function replaceRules(previous, next) {
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: previous.map(rule => rule.id),
    addRules: next
  });
}

// DNR 更新具有原子性，成功后再发布配置。存储失败则恢复上一次实际规则。
function updateConfig(mutator) {
  return enqueue(async () => {
    const current = await loadConfig();
    const draft = mutator(structuredClone(current));
    if (draft === null) return; // 官方规则未变化
    const config = normalizeConfig(draft);
    const next = compile(config);
    const previous = await chrome.declarativeNetRequest.getDynamicRules();
    await replaceRules(previous, next);
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: config });
    } catch (error) {
      try {
        await replaceRules(next, previous);
      } catch (rollbackError) {
        console.error('Failed to restore network rules', rollbackError);
        throw new Error('Could not save configuration or restore rules. Reload the extension.');
      }
      throw error;
    }
    await syncBadge(config, next.length).catch(error => console.warn('Badge update failed', error));
    return { config, activeRuleCount: next.length };
  });
}

function setupContextMenus() {
  if (!chrome.contextMenus) return;
  const ignoreLastError = () => {
    void chrome.runtime.lastError;
  };
  chrome.contextMenus.removeAll(() => {
    ignoreLastError();
    chrome.contextMenus.create(
      { id: MENU_COPY_LINK, title: 'Copy cleaned link', contexts: ['link'] },
      ignoreLastError
    );
    chrome.contextMenus.create(
      { id: MENU_COPY_PAGE, title: 'Copy cleaned page URL', contexts: ['page'] },
      ignoreLastError
    );
  });
}

// 在目标页面上下文复制并展示轻量提示（无需常驻 content script）
const copyAndToastInPage = (text, message) => {
  const showToast = (msg, ok) => {
    const existing = document.getElementById('__pure_url_toast__');
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.id = '__pure_url_toast__';
    el.textContent = msg;
    Object.assign(el.style, {
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      zIndex: '2147483647',
      padding: '9px 14px',
      borderRadius: '10px',
      background: ok ? 'rgba(15, 23, 42, 0.92)' : 'rgba(185, 28, 28, 0.92)',
      color: '#ffffff',
      fontSize: '12.5px',
      fontWeight: '600',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.24)',
      backdropFilter: 'blur(8px)',
      opacity: '0',
      transform: 'translateY(8px)',
      transition: 'opacity 0.18s ease, transform 0.18s ease',
      pointerEvents: 'none'
    });
    (document.body || document.documentElement).appendChild(el);
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    });
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(() => el.remove(), 220);
    }, 2000);
  };

  const fallbackCopy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      (document.body || document.documentElement).appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      showToast(ok ? message : 'Copy failed. Please copy manually.', ok);
    } catch (_) {
      showToast('Copy failed. Please copy manually.', false);
    }
  };

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(text).then(
      () => showToast(message, true),
      () => fallbackCopy()
    );
  } else {
    fallbackCopy();
  }
};

// ===== Message Handlers =====

const MESSAGE_HANDLERS = {
  async getConfig() {
    return enqueue(async () => {
      const config = await loadConfig();
      const active = await chrome.declarativeNetRequest.getDynamicRules();
      return { status: 'ok', config, activeRuleCount: active.length,
        outOfSync: ruleSignature(active) !== ruleSignature(compile(config)) };
    });
  },

  async saveConfig(request) {
    const res = await updateConfig(current => {
      if (request.baseConfig && JSON.stringify(current) !== JSON.stringify(normalizeConfig(request.baseConfig))) {
        throw new Error('Configuration changed in another window. Try again.');
      }
      return request.config;
    });
    return { status: 'ok', ...res };
  },

  async refreshSource() {
    await refreshSource('manual');
    return { status: 'ok' };
  },

  async setEnabled(request) {
    const res = await updateConfig((cfg) => {
      cfg.enabled = Boolean(request.enabled);
      return cfg;
    });
    return { status: 'ok', ...res };
  },

  async togglePreset(request) {
    const presetId = String(request.presetId || '');
    const enable = Boolean(request.enabled);
    const res = await updateConfig((cfg) => {
      const set = new Set(cfg.disabledPresets);
      if (enable) set.delete(presetId);
      else set.add(presetId);
      cfg.disabledPresets = [...set];
      return cfg;
    });
    return { status: 'ok', ...res };
  },

  async toggleWhitelist(request) {
    const domain = normalizeDomain(request.domain);
    if (!domain) return { status: 'error', error: 'Invalid domain' };

    const res = await updateConfig((cfg) => {
      if (cfg.whitelistDomains.some(parent => domain.endsWith('.' + parent))) {
        throw new Error('Remove the parent domain from the allowlist in Settings.');
      }
      const idx = cfg.whitelistDomains.indexOf(domain);
      if (idx >= 0) cfg.whitelistDomains.splice(idx, 1);
      else cfg.whitelistDomains.push(domain);
      return cfg;
    });
    return { status: 'ok', ...res };
  },

  async toggleQuickSiteParam(request) {
    const hostname = normalizeDomain(request.hostname);
    const [param] = normalizeParamList([request.param]);
    if (!hostname || !param || param !== request.param) {
      return { status: 'error', error: 'Unable to add this parameter or domain' };
    }

    const res = await updateConfig((cfg) => {
      // The popup only edits this site rule and cannot alter other scopes or presets.
      const existingIdx = cfg.customRules.findIndex(
        r => isQuickSiteRule(r, hostname) && r.params.includes(param)
      );
      if (existingIdx >= 0) {
        const rule = cfg.customRules[existingIdx];
        rule.params = rule.params.filter((p) => p !== param);
        if (rule.params.length === 0) cfg.customRules.splice(existingIdx, 1);
        return cfg;
      }

      const targetIdx = cfg.customRules.findIndex(r => isQuickSiteRule(r, hostname));
      if (targetIdx >= 0) {
        const rule = cfg.customRules[targetIdx];
        rule.params.push(param);
      } else {
        cfg.customRules.unshift({
          id: `site-${hostname}-${Date.now()}`,
          name: `${hostname} site rule`,
          enabled: true,
          domains: [hostname],
          pathFilter: '',
          params: [param]
        });
      }
      return cfg;
    });
    return { status: 'ok', ...res };
  },

  async cleanCurrentTab(request) {
    const tabId = Number(request.tabId);
    const rawUrl = String(request.url || '');
    if (!Number.isFinite(tabId) || !rawUrl) return { status: 'error', error: 'Invalid tab' };

    const tab = await chrome.tabs.get(tabId);
    if (tab.url !== rawUrl) return { status: 'error', error: 'The page changed. Try again.' };
    const config = await loadConfig();
    const result = cleanUrl(rawUrl, config, { ignoreGlobalToggle: true });
    if (result.ok && result.changed) {
      await chrome.tabs.update(tabId, { url: result.cleanedUrl });
      return {
        status: 'ok',
        changed: true,
        cleanedUrl: result.cleanedUrl,
        removedCount: result.removedParams.length
      };
    }
    return { status: 'ok', changed: false };
  }
};

// ===== Event Listeners =====

if (chrome.contextMenus && chrome.contextMenus.onClicked) {
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    try {
      const rawUrl = info.menuItemId === MENU_COPY_LINK ? info.linkUrl : info.pageUrl;
      if (!rawUrl || !tab || !tab.id || !isHttpUrl(tab.url)) return;

      const config = await loadConfig();
      const result = cleanUrl(rawUrl, config, { ignoreGlobalToggle: true });
      const textToCopy = result.ok ? result.cleanedUrl : rawUrl;
      const toastMsg = result.ok && result.changed
        ? `PureURL: copied after removing ${result.removedParams.length} tracking parameters`
        : 'PureURL: clean URL copied';

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: copyAndToastInPage,
        args: [textToCopy, toastMsg]
      });
    } catch (_) {}
  });
}

if (chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener(async (command) => {
    if (command === 'toggle-pure-url') {
      await updateConfig((cfg) => {
        cfg.enabled = !cfg.enabled;
        return cfg;
      }).catch(error => console.error("快捷键切换失败", error));
    }
  });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const handler = request && MESSAGE_HANDLERS[request.action];
  if (!handler) return false;

  (async () => {
    try {
      sendResponse(await handler(request));
    } catch (err) {
      console.error(`处理消息 ${request.action} 失败:`, err);
      sendResponse({ status: 'error', error: err && err.message ? err.message : 'Action failed' });
    }
  })();
  return true;
});

function initialize() {
  setupContextMenus();
  updateConfig(config => config).then(async () => {
    if (!await chrome.alarms.get(SOURCE_ALARM)) {
      chrome.alarms.create(SOURCE_ALARM, { periodInMinutes: 1440 });
    }
    await refreshSource('startup');
  }).catch(error => console.error('Initialization or update failed', error));
}

chrome.runtime.onInstalled.addListener(initialize);
chrome.runtime.onStartup.addListener(initialize);

// 普通导航由 DNR 先处理。提交后补齐未枚举的 utm_*，并处理同文档导航。
async function cleanNavigation({ tabId, frameId, documentId, url }) {
  if (frameId !== 0 || tabId < 0 || !documentId || !isHttpUrl(url) || !url.includes('?')) return;
  const config = await enqueue(loadConfig);
  if (!config.enabled) return;
  const result = cleanUrl(url, config);
  if (!result.changed) return;
  await chrome.scripting.executeScript({
    target: { tabId, documentIds: [documentId] },
    injectImmediately: true,
    func: (expected, cleaned) => {
      // 等待期间页面可能已再次跳转。保留路由状态，不增加历史记录。
      if (location.href === expected) history.replaceState(history.state, '', cleaned);
    },
    args: [url, result.cleanedUrl]
  });
}

function handleNavigation(details) {
  cleanNavigation(details).catch(error => console.debug('页面已离开或不允许净化', error));
}

const navigationFilter = { url: [{ schemes: ['http', 'https'] }] };
chrome.webNavigation.onCommitted.addListener(handleNavigation, navigationFilter);
chrome.webNavigation.onHistoryStateUpdated.addListener(handleNavigation, navigationFilter);

const SOURCE_ALARM = 'clearurls-daily';
const SOURCE_STATUS = 'clearUrlsStatus';
let sourceUpdate;

async function fetchSourceFile(file) {
  const response = await fetch('https://rules2.clearurls.xyz/' + file, {
    credentials: 'omit', redirect: 'error', cache: 'no-store',
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('Download failed HTTP ' + response.status);
  const data = await response.arrayBuffer();
  if (data.byteLength > 2 * 1024 * 1024) throw new Error('Rule file exceeds 2 MB');
  return data;
}

async function downloadSource() {
  const [data, hash] = await Promise.all([
    fetchSourceFile('data.minify.json'), fetchSourceFile('rules.minify.hash')
  ]);
  const decoder = new TextDecoder();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  const hex = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (hex !== decoder.decode(hash).trim().toLowerCase()) throw new Error('Rule file SHA-256 check failed');
  return ClearUrlsImport.convert(JSON.parse(decoder.decode(data))).rules;
}

async function syncSource(trigger) {
  const manual = trigger === 'manual';
  const config = await enqueue(loadConfig);
  const status = (await chrome.storage.local.get(SOURCE_STATUS))[SOURCE_STATUS] || {};
  if (!manual && !config.autoUpdate) return;
  if (trigger === 'startup' && Date.now() - status.checkedAt < 86400000) return;
  try {
    const rules = await downloadSource();
    await updateConfig(current => {
      // 下载期间仍允许用户修改配置，停用自动更新或手动换源时放弃本次写入。
      if ((!manual && !current.autoUpdate) ||
          JSON.stringify(current.clearUrls) !== JSON.stringify(config.clearUrls)) {
        throw new Error('Rule settings changed. Update cancelled');
      }
      if (JSON.stringify(current.clearUrls) === JSON.stringify(rules)) return null;
      current.clearUrls = rules;
      return current;
    });
    const now = Date.now();
    await chrome.storage.local.set({ [SOURCE_STATUS]: { checkedAt: now, successAt: now } });
  } catch (error) {
    await chrome.storage.local.set({ [SOURCE_STATUS]: {
      checkedAt: Date.now(), successAt: status.successAt, error: error.message
    } });
    throw error;
  }
}

function refreshSource(trigger) {
  if (!sourceUpdate) {
    sourceUpdate = syncSource(trigger).finally(() => { sourceUpdate = null; });
  }
  return sourceUpdate;
}

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === SOURCE_ALARM) refreshSource('alarm').catch(error => console.warn('Rule update failed', error));
});
