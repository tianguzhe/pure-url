importScripts('rules.js');

const {
  normalizeConfig,
  normalizeDomain,
  normalizeParamList,
  ruleMatchesUrl,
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
  return normalizeConfig(stored[STORAGE_KEY]);
}

async function persistConfig(config) {
  const normalized = normalizeConfig(config);
  await chrome.storage.local.set({ [STORAGE_KEY]: normalized });
  return normalized;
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
    ? `PureURL · 链接净化（已启用 · ${activeRuleCount} 条生效规则）`
    : 'PureURL · 链接净化（已暂停）';

  await chrome.action.setBadgeText({ text: badgeText });
  await chrome.action.setBadgeBackgroundColor({ color: badgeColor });
  if (chrome.action.setBadgeTextColor) {
    await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  }
  await chrome.action.setTitle({ title });
}

function syncDnrAndBadge(configOverride) {
  const run = async () => {
    const config = configOverride ? normalizeConfig(configOverride) : await loadConfig();
    const nextRules = buildDnrRules(config);
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingRules.map((r) => r.id),
      addRules: nextRules
    });

    await syncBadge(config, nextRules.length);
    return { config, activeRuleCount: nextRules.length };
  };

  const next = syncQueue.then(run, run);
  syncQueue = next.catch(() => {});
  return next;
}

async function updateConfig(mutator) {
  const current = await loadConfig();
  const nextDraft = mutator(structuredClone(current)) || current;
  const saved = await persistConfig(nextDraft);
  return await syncDnrAndBadge(saved);
}

function setupContextMenus() {
  if (!chrome.contextMenus) return;
  const ignoreLastError = () => {
    void chrome.runtime.lastError;
  };
  chrome.contextMenus.removeAll(() => {
    ignoreLastError();
    chrome.contextMenus.create(
      { id: MENU_COPY_LINK, title: '复制净化后的链接', contexts: ['link'] },
      ignoreLastError
    );
    chrome.contextMenus.create(
      { id: MENU_COPY_PAGE, title: '复制当前页净化链接', contexts: ['page'] },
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
      showToast(ok ? message : '复制失败，请手动复制', ok);
    } catch (_) {
      showToast('复制失败，请手动复制', false);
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
    const config = await loadConfig();
    return { status: 'ok', config, activeRuleCount: buildDnrRules(config).length };
  },

  async saveConfig(request) {
    const saved = await persistConfig(request.config);
    const res = await syncDnrAndBadge(saved);
    return { status: 'ok', ...res };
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
    if (!domain) return { status: 'error', error: '无效域名' };

    const res = await updateConfig((cfg) => {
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
    if (!hostname || !param) return { status: 'error', error: '无效参数或域名' };

    let urlObj = null;
    if (typeof request.url === 'string' && request.url) {
      try {
        urlObj = new URL(request.url);
      } catch (_) {}
    }

    const res = await updateConfig((cfg) => {
      const matchOpts = { requireDomains: true };

      // 1. 已有匹配当前站点的自定义规则包含该参数 -> 移除（为空则删规则）
      const existingIdx = cfg.customRules.findIndex(
        (r) => ruleMatchesUrl(r, hostname, urlObj, matchOpts) && r.params.includes(param)
      );
      if (existingIdx >= 0) {
        const rule = cfg.customRules[existingIdx];
        rule.params = rule.params.filter((p) => p !== param);
        if (rule.params.length === 0) cfg.customRules.splice(existingIdx, 1);
        return cfg;
      }

      // 2. 否则追加到同域名无路径规则，其次追加到覆盖当前站点的单域名规则
      let targetIdx = cfg.customRules.findIndex(
        (r) => r.domains.length === 1 && r.domains[0] === hostname && !r.pathFilter
      );
      if (targetIdx < 0) {
        targetIdx = cfg.customRules.findIndex(
          (r) => r.domains.length === 1 && ruleMatchesUrl(r, hostname, urlObj, matchOpts)
        );
      }

      if (targetIdx >= 0) {
        const rule = cfg.customRules[targetIdx];
        if (!rule.params.includes(param)) rule.params.push(param);
        rule.enabled = true;
      } else {
        cfg.customRules.unshift({
          id: `site-${hostname}-${Date.now()}`,
          name: `${hostname} 站点规则`,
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
    if (!Number.isFinite(tabId) || !rawUrl) return { status: 'error', error: '无效标签页' };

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
        ? `PureURL：已复制（移除 ${result.removedParams.length} 个追踪参数）`
        : 'PureURL：链接已干净，已复制';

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
      }).catch(() => {});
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
      sendResponse({ status: 'error', error: err && err.message ? err.message : '操作失败' });
    }
  })();
  return true;
});

chrome.runtime.onInstalled.addListener(async () => {
  setupContextMenus();
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const config = normalizeConfig(stored[STORAGE_KEY]);
  if (!stored[STORAGE_KEY]) {
    await persistConfig(config);
  }
  await syncDnrAndBadge(config);
});

chrome.runtime.onStartup.addListener(async () => {
  setupContextMenus();
  await syncDnrAndBadge();
});
