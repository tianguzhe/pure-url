const {
  PRESET_GROUPS,
  normalizeConfig,
  isQuickSiteRule,
  cleanUrl,
  getPresetParamCount,
  domainMatches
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
let activeRuleCount = 0;
let outOfSync = false;

function acceptConfig(resp) {
  currentConfig = resp.config;
  activeRuleCount = resp.activeRuleCount;
  outOfSync = Boolean(resp.outOfSync);
  renderAll();
}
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
    acceptConfig(resp);
  } else {
    renderAll();
    showError(resp.error || 'Action failed. Try again.');
  }
  return resp;
}

function getCustomSiteParams(hostname, config) {
  const params = new Set();
  for (const r of config.customRules) {
    if (isQuickSiteRule(r, hostname)) {
      for (const p of r.params) params.add(p);
    }
  }
  return params;
}

function showError(message) {
  siteStatusEl.className = 'site-status';
  siteStatusEl.textContent = message;
  siteStatusEl.title = message;
}

function renderHeader(config) {
  masterToggle.checked = config.enabled;
  toggleWrap.classList.toggle('active', config.enabled);
  toggleText.textContent = config.enabled ? 'Enabled' : 'Paused';
  ruleCountTag.textContent = outOfSync ? 'Rules out of sync' : config.enabled ? `${activeRuleCount} rules` : 'Paused';
}

function renderUnsupportedSite() {
  lastCleanResult = null;
  siteHostEl.textContent = 'Unsupported page';
  siteStatusEl.textContent = 'Only http/https pages are supported';
  siteStatusEl.className = 'site-status';
  whitelistBtn.disabled = true;
  whitelistBtn.textContent = 'Allow this site';
  whitelistBtn.classList.remove('is-whitelisted');
  paramsHintEl.textContent = '';
  cleanTabBtn.disabled = true;
  cleanTabBtn.textContent = 'Clean this page';
  copyCleanBtn.disabled = true;

  const note = document.createElement('div');
  note.className = 'params-clean-note';
  note.textContent = 'Open a webpage to inspect and remove tracking parameters.';
  paramsChipsEl.appendChild(note);
}

function renderParamChips(urlObj, hostname, customSiteParams, removedMap) {
  const allParams = [...urlObj.searchParams.entries()];
  if (allParams.length === 0) {
    paramsHintEl.textContent = '';
    const note = document.createElement('div');
    note.className = 'params-clean-note';
    note.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
    const text = document.createElement('span');
    text.textContent = 'This URL is already clean';
    note.appendChild(text);
    paramsChipsEl.appendChild(note);
    return;
  }

  paramsHintEl.textContent = 'Click a parameter to add or remove it from this site rule';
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
      chip.title = `${key}=${val}\nAdded to ${hostname} rule. Click to remove.`;
    } else if (matchedRule) {
      chip.classList.add('matched-preset');
      prefix = '✓';
      chip.title = `${key}=${val}\nMatched ${matchedRule}. Click to add to this site rule.`;
    } else {
      chip.title = `${key}=${val}\nClick to add "${key}" to the ${hostname} rule`;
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
      applyBgMutation({ action: 'toggleQuickSiteParam', hostname, param: key });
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

  const parent = config.whitelistDomains.find(d => d !== hostname && domainMatches(hostname, d));
  whitelistBtn.disabled = false;
  whitelistBtn.textContent = parent ? 'Manage allowlist' : whitelisted ? 'Remove from allowlist' : 'Allow this site';
  whitelistBtn.classList.toggle('is-whitelisted', whitelisted);

  if (whitelisted) {
    siteStatusEl.textContent = parent ? `Allowed by ${parent} allowlist` : 'This site is allowlisted';
    siteStatusEl.className = 'site-status whitelisted';
  } else if (!config.enabled) {
    siteStatusEl.textContent = 'URL cleaning is paused';
    siteStatusEl.className = 'site-status';
  } else if (res.changed) {
    siteStatusEl.textContent = `${res.removedParams.length} tracking parameters found`;
    siteStatusEl.className = 'site-status protected';
  } else {
    siteStatusEl.textContent = 'Protected · tracking blocked';
    siteStatusEl.className = 'site-status protected';
  }

  const customSiteParams = getCustomSiteParams(hostname, config);
  const removedMap = new Map(res.removedParams.map((p) => [p.key, p.ruleName]));
  renderParamChips(urlObj, hostname, customSiteParams, removedMap);

  const canClean = forcePreview.ok && forcePreview.changed;
  cleanTabBtn.disabled = !canClean;
  cleanTabBtn.textContent = canClean ? `Clean now (-${forcePreview.removedParams.length})` : 'Page is clean';
  copyCleanBtn.disabled = false;
}

function renderPresets(config) {
  const disabledSet = new Set(config.disabledPresets);
  presetsCountEl.textContent = `${PRESET_GROUPS.length - disabledSet.size}/${PRESET_GROUPS.length} Enabled`;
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
    subEl.textContent = `${group.badge} · ${getPresetParamCount(group)} params`;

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
  if (outOfSync) showError('Rules are out of sync. Reload the extension.');
}

masterToggle.addEventListener('change', () => {
  applyBgMutation({ action: 'setEnabled', enabled: masterToggle.checked });
});

whitelistBtn.addEventListener('click', () => {
  if (!lastCleanResult || !lastCleanResult.hostname) return;
  const host = lastCleanResult.hostname;
  if (currentConfig.whitelistDomains.some(d => d !== host && domainMatches(host, d))) {
    chrome.runtime.openOptionsPage();
    return;
  }
  applyBgMutation({ action: 'toggleWhitelist', domain: lastCleanResult.hostname });
});

cleanTabBtn.addEventListener('click', async () => {
  if (!activeTab || !activeTab.id || !activeTab.url) return;
  const resp = await sendBg({
    action: 'cleanCurrentTab',
    tabId: activeTab.id,
    url: activeTab.url
  });
  if (resp.status !== 'ok') showError(resp.error || 'Cleaning failed');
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
    copyCleanBtn.textContent = preview.changed ? `Copied (-${preview.removedParams.length}) ✓` : 'Copied ✓';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyCleanBtn.classList.remove('copied');
      copyCleanBtn.textContent = 'Copy clean URL';
    }, 1500);
  } catch (_) {
    copyCleanBtn.textContent = 'Copy failed';
  }
});

optionsBtn.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.pureUrlConfig) {
    refreshConfig();
  }
});

async function refreshConfig() {
  const resp = await sendBg({ action: 'getConfig' });
  if (resp.status === 'ok') acceptConfig(resp);
  else showError(resp.error || 'Failed to load configuration');
}

chrome.tabs.onUpdated.addListener((id, change) => {
  if (id === activeTab?.id && change.url) {
    activeTab.url = change.url;
    renderAll();
  }
});

document.addEventListener('DOMContentLoaded', async () => {
  [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await refreshConfig();
});
