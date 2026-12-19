const {
  PRESET_GROUPS,
  DEFAULT_CONFIG,
  normalizeConfig,
  normalizeDomain,
  normalizeDomainList,
  normalizeParamList,
  normalizePathFilter,
  ruleScopeKey,
  findMatchingSitePresets,
  cleanUrl,
  getPresetParamCount
} = globalThis.PureUrlRules;

const SAMPLE_URL =
  'https://www.google.com/search?q=%E6%B5%8B%E8%AF%95&oq=%E6%B5%8B%E8%AF%95&gs_lcrp=EgZjaHJvbWUyBggAEEUYOTIGCAEQRRg90gEIMTE3MmowajeoAgiwAgHxBRvKU2tcwLAF&sourceid=chrome&source=chrome.ob&ie=UTF-8';

const summarySubtitle = document.getElementById('summary-subtitle');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importFile = document.getElementById('import-file');
const resetBtn = document.getElementById('reset-btn');

const fillSampleBtn = document.getElementById('fill-sample-btn');
const testerInput = document.getElementById('tester-input');
const testerResult = document.getElementById('tester-result');

const ruleNameInput = document.getElementById('rule-name');
const ruleDomainsInput = document.getElementById('rule-domains');
const rulePathInput = document.getElementById('rule-path');
const ruleParamInput = document.getElementById('rule-param-input');
const addParamBtn = document.getElementById('add-param-btn');
const paramTagList = document.getElementById('param-tag-list');
const paramCountHint = document.getElementById('param-count-hint');
const presetMatchPill = document.getElementById('preset-match-pill');
const importPresetBtn = document.getElementById('import-preset-btn');
const clearParamsBtn = document.getElementById('clear-params-btn');
const saveRuleBtn = document.getElementById('save-rule-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const customRulesList = document.getElementById('custom-rules-list');

const whitelistInput = document.getElementById('whitelist-input');
const addWhitelistBtn = document.getElementById('add-whitelist-btn');
const whitelistTags = document.getElementById('whitelist-tags');

const presetSummary = document.getElementById('preset-summary');
const presetRulesList = document.getElementById('preset-rules-list');
const toastEl = document.getElementById('toast');

let currentConfig = normalizeConfig(null);
let activeRuleCount = 0;
let outOfSync = false;
let toastTimer = null;

function acceptConfig(resp) {
  currentConfig = resp.config;
  activeRuleCount = resp.activeRuleCount;
  outOfSync = Boolean(resp.outOfSync);
  renderAll();
}

const draft = {
  editingRuleId: null,
  params: [],
  overridePresetIds: [],
  presetImported: false,
  lastAutoImportedDomainKey: ''
};

// ===== Utilities =====

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2400);
}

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

async function saveFullConfig(nextConfig, toastMsg) {
  const resp = await sendBg({ action: 'saveConfig', config: nextConfig, baseConfig: currentConfig });
  if (resp.status === 'ok' && resp.config) {
    acceptConfig(resp);
    if (toastMsg) showToast(toastMsg);
    return true;
  } else {
    await refreshConfig();
    showToast(`Save failed: ${resp.error || 'check the rule format'}`);
  }
}

function createBadge(text) {
  const el = document.createElement('span');
  el.className = 'rule-badge';
  el.textContent = text;
  return el;
}

function createButton(text, className, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = text;
  btn.addEventListener('click', onClick);
  return btn;
}

function getMatchedActivePresets(domains, pathFilter) {
  const disabledSet = new Set(currentConfig.disabledPresets);
  return findMatchingSitePresets(domains, pathFilter).filter((p) => !disabledSet.has(p.id));
}

// ===== Parameter Tag Editor =====

function renderParamTags() {
  const domains = normalizeDomainList(ruleDomainsInput.value);
  const pathFilter = normalizePathFilter(rulePathInput.value);
  const matched = findMatchingSitePresets(domains, pathFilter);
  const presetParamSet = new Set(matched.flatMap((m) => m.params));

  paramCountHint.textContent = `${draft.params.length} parameters`;
  clearParamsBtn.style.display = draft.params.length > 0 ? 'inline-flex' : 'none';

  const hasOverrides = draft.overridePresetIds.some((id) => matched.some((m) => m.id === id));
  if (matched.length > 0) {
    const names = matched.map((m) => m.name).join(' / ');
    presetMatchPill.textContent = hasOverrides ? `Imported: ${names}` : `Matches: ${names}`;
    presetMatchPill.classList.add('visible');
    importPresetBtn.style.display = 'inline-flex';
    importPresetBtn.textContent = hasOverrides ? 'Re-import built-in parameters' : 'Import built-in parameters';
  } else {
    presetMatchPill.textContent = '';
    presetMatchPill.classList.remove('visible');
    importPresetBtn.style.display = 'none';
  }

  paramTagList.innerHTML = '';
  if (draft.params.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'param-empty-hint';
    empty.textContent = 'No parameters yet. Add one below or enter a domain to match built-in rules.';
    paramTagList.appendChild(empty);
    return;
  }

  for (const param of draft.params) {
    const isFromPreset = presetParamSet.has(param);
    const tag = document.createElement('span');
    tag.className = `param-tag${isFromPreset ? ' from-preset' : ''}`;
    tag.title = isFromPreset
      ? `Built-in parameter: ${param}. Click × to remove it from this site.`
      : `Custom parameter: ${param}. Click × to delete it.`;

    const removeBtn = createButton('×', 'param-tag-remove', () => {
      draft.params = draft.params.filter((p) => p !== param);
      renderParamTags();
    });
    removeBtn.setAttribute('aria-label', `Delete parameter ${param}`);
    removeBtn.title = `Delete ${param}`;

    const label = document.createElement('span');
    label.textContent = param;

    tag.append(removeBtn, label);
    paramTagList.appendChild(tag);
  }
}

function addDraftParamsFromRaw(rawText) {
  const parsed = normalizeParamList(rawText);
  if (parsed.length === 0) return 0;
  let added = 0;
  for (const p of parsed) {
    if (!draft.params.includes(p)) {
      draft.params.push(p);
      added++;
    }
  }
  renderParamTags();
  return added;
}

function commitParamInput() {
  const raw = ruleParamInput.value;
  if (!raw.trim()) return;
  addDraftParamsFromRaw(raw);
  ruleParamInput.value = '';
}

function importMatchedPresetsIntoDraft({ silent = false, fillPathIfEmpty = true } = {}) {
  const domains = normalizeDomainList(ruleDomainsInput.value);
  const pathFilter = normalizePathFilter(rulePathInput.value);
  const matched = getMatchedActivePresets(domains, pathFilter);
  if (matched.length === 0) return 0;

  const presetParams = [...new Set(matched.flatMap((m) => m.params))];
  const presetIds = matched.map((m) => m.id);
  const allPaths = new Set(matched.flatMap((m) => m.pathFilters));

  const beforeLen = draft.params.length;
  draft.params = [...new Set([...presetParams, ...draft.params])];
  draft.overridePresetIds = [...new Set([...draft.overridePresetIds, ...presetIds])];
  draft.presetImported = true;

  if (fillPathIfEmpty && !pathFilter && allPaths.size === 1) {
    rulePathInput.value = [...allPaths][0];
  }

  renderParamTags();
  if (!silent) {
    const names = matched.map((m) => m.name).join('、');
    const added = draft.params.length - beforeLen;
    showToast(
      added > 0
        ? `Imported built-in parameters from ${names} (+${added}). Click × to remove any.`
        : `Built-in parameters from ${names} are already listed`
    );
  }
  return presetParams.length;
}

function resetRuleForm() {
  draft.editingRuleId = null;
  draft.params = [];
  draft.overridePresetIds = [];
  draft.presetImported = false;
  draft.lastAutoImportedDomainKey = '';
  ruleNameInput.value = '';
  ruleDomainsInput.value = '';
  rulePathInput.value = '';
  ruleParamInput.value = '';
  saveRuleBtn.textContent = 'Add rule';
  cancelEditBtn.style.display = 'none';
  renderParamTags();
}

function openRuleForEdit(rule) {
  draft.editingRuleId = rule.id;
  draft.params = [...rule.params];
  draft.overridePresetIds = [...(rule.overridePresetIds || [])];
  draft.presetImported = Boolean(rule.presetImported);

  ruleNameInput.value = rule.name;
  ruleDomainsInput.value = rule.domains.join(', ');
  rulePathInput.value = rule.pathFilter;
  ruleParamInput.value = '';
  saveRuleBtn.textContent = 'Save changes';
  cancelEditBtn.style.display = 'inline-flex';

  // Import matching built-in parameters when editing a custom rule for the first time
  if (!draft.presetImported) {
    const importedCount = importMatchedPresetsIntoDraft({ silent: true, fillPathIfEmpty: true });
    if (importedCount > 0) {
      const names = getMatchedActivePresets(rule.domains, rulePathInput.value)
        .map((m) => m.name)
        .join('、');
      showToast(`Imported built-in parameters from ${names}. Click × to remove any.`);
    }
  }

  renderParamTags();
  ruleParamInput.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== Section Renderers =====

function renderSummary() {
  const dnrCount = activeRuleCount;
  const statusText = outOfSync ? 'Rules are out of sync. Reload the extension.' : currentConfig.enabled
    ? `Enabled · ${dnrCount} active network rules`
    : 'URL cleaning is paused';
  summarySubtitle.textContent = `${statusText} · ${currentConfig.customRules.length} custom rules · ${currentConfig.whitelistDomains.length} allowlisted domains`;
}

function renderTester() {
  const raw = testerInput.value.trim();
  testerResult.innerHTML = '';

  if (!raw) {
    const hint = document.createElement('div');
    hint.className = 'form-hint';
    hint.textContent = 'Paste an http/https URL to preview matching rules and the cleaned result.';
    testerResult.appendChild(hint);
    return;
  }

  const res = cleanUrl(raw, currentConfig, { ignoreGlobalToggle: true });
  if (!res.ok) {
    const err = document.createElement('div');
    err.className = 'form-hint';
    err.textContent = res.error;
    testerResult.appendChild(err);
    return;
  }

  const headRow = document.createElement('div');
  headRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px';

  const statusSpan = document.createElement('span');
  statusSpan.className = 'form-label';
  if (res.whitelisted) {
    statusSpan.textContent = `${res.hostname} is allowlisted. URLs are unchanged.`;
  } else if (res.changed) {
    statusSpan.textContent = `Cleaned: removed ${res.removedParams.length} parameters (${res.matchedRules.join(', ')})`;
  } else {
    statusSpan.textContent = 'No changes needed. No tracking parameters found';
  }

  const copyBtn = createButton('Copy result', 'btn sm', async () => {
    try {
      await navigator.clipboard.writeText(res.cleanedUrl);
      showToast('Clean URL copied');
    } catch (_) {}
  });

  headRow.append(statusSpan, copyBtn);

  const urlBox = document.createElement('div');
  urlBox.className = 'tester-url';
  urlBox.textContent = res.cleanedUrl;

  testerResult.append(headRow, urlBox);

  if (res.removedParams.length > 0 || res.keptParams.length > 0) {
    const tags = document.createElement('div');
    tags.className = 'tag-list';

    for (const p of res.removedParams) {
      const t = document.createElement('span');
      t.className = 'tag removed';
      t.title = `Matched rule: ${p.ruleName}`;
      t.textContent = `− ${p.key}`;
      tags.appendChild(t);
    }

    for (const p of res.keptParams) {
      const t = document.createElement('span');
      t.className = 'tag kept';
      t.title = `Kept parameter: ${p.key}=${p.value}`;
      t.textContent = `✓ ${p.key}`;
      tags.appendChild(t);
    }

    testerResult.appendChild(tags);
  }
}

function renderCustomRules() {
  customRulesList.innerHTML = '';
  if (currentConfig.customRules.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No custom rules yet. Add one above or create one from the popup.';
    customRulesList.appendChild(empty);
    return;
  }

  for (const rule of currentConfig.customRules) {
    const row = document.createElement('div');
    row.className = `rule-row${rule.enabled ? '' : ' disabled'}`;

    const info = document.createElement('div');
    info.className = 'rule-info';

    const titleLine = document.createElement('div');
    titleLine.className = 'rule-title-line';

    const nameEl = document.createElement('span');
    nameEl.className = 'rule-name';
    nameEl.textContent = rule.name;

    titleLine.append(
      nameEl,
      createBadge(rule.domains.length > 0 ? rule.domains.join(', ') : 'All sites')
    );
    if (rule.pathFilter) titleLine.appendChild(createBadge(`Path: ${rule.pathFilter}`));
    if (rule.overridePresetIds && rule.overridePresetIds.length > 0) {
      titleLine.appendChild(createBadge('Overrides built-in rules'));
    }

    const paramsEl = document.createElement('div');
    paramsEl.className = 'rule-params';
    paramsEl.textContent = `Remove parameters (${rule.params.length}): ${rule.params.join(', ')}`;

    info.append(titleLine, paramsEl);

    const controls = document.createElement('div');
    controls.className = 'rule-controls';
    controls.append(
      createButton(rule.enabled ? 'Pause' : 'Enable', 'btn sm', () => {
        const next = structuredClone(currentConfig);
        const target = next.customRules.find((r) => r.id === rule.id);
        if (target) target.enabled = !target.enabled;
        saveFullConfig(next, target && target.enabled ? 'Enabled rule' : 'Paused rule');
      }),
      createButton('Edit', 'btn sm', () => openRuleForEdit(rule)),
      createButton('Delete', 'btn sm danger', () => {
        const next = structuredClone(currentConfig);
        next.customRules = next.customRules.filter((r) => r.id !== rule.id);
        if (draft.editingRuleId === rule.id) resetRuleForm();
        saveFullConfig(next, 'Custom rule deleted');
      })
    );

    row.append(info, controls);
    customRulesList.appendChild(row);
  }
}

function renderWhitelist() {
  whitelistTags.innerHTML = '';
  if (currentConfig.whitelistDomains.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No allowlisted domains yet. Add one here or from the popup.';
    whitelistTags.appendChild(empty);
    return;
  }

  for (const domain of currentConfig.whitelistDomains) {
    const tag = document.createElement('span');
    tag.className = 'tag neutral';
    tag.textContent = domain;

    const removeBtn = createButton('×', '', () => {
      const next = structuredClone(currentConfig);
      next.whitelistDomains = next.whitelistDomains.filter((d) => d !== domain);
      saveFullConfig(next, `${domain} removed from allowlist`);
    });
    removeBtn.title = `Remove ${domain}`;

    tag.appendChild(removeBtn);
    whitelistTags.appendChild(tag);
  }
}

function renderPresets() {
  const disabledSet = new Set(currentConfig.disabledPresets);
  presetSummary.textContent = `${PRESET_GROUPS.length - disabledSet.size}/${PRESET_GROUPS.length} groups enabled`;
  presetRulesList.innerHTML = '';

  for (const group of PRESET_GROUPS) {
    const isActive = !disabledSet.has(group.id);
    const row = document.createElement('div');
    row.className = `rule-row${isActive ? '' : ' disabled'}`;

    const info = document.createElement('div');
    info.className = 'rule-info';

    const titleLine = document.createElement('div');
    titleLine.className = 'rule-title-line';

    const nameEl = document.createElement('span');
    nameEl.className = 'rule-name';
    nameEl.textContent = group.name;
    titleLine.append(nameEl, createBadge(`${group.badge} · ${getPresetParamCount(group)} params`));

    const metaEl = document.createElement('div');
    metaEl.className = 'rule-meta';
    metaEl.textContent = `${group.description} ${group.keepNote}。`;

    const detailLines = group.entries.map((entry) => {
      const scope = entry.domains.length > 0
        ? `${entry.domains.slice(0, 4).join(', ')}${entry.domains.length > 4 ? ` and ${entry.domains.length} more` : ''}`
        : 'All sites';
      const pathPart = entry.pathFilter ? ` [${entry.pathFilter}]` : '';
      return `${scope}${pathPart}: ${entry.params.join(', ')}`;
    });

    const paramsEl = document.createElement('div');
    paramsEl.className = 'rule-params';
    paramsEl.textContent = detailLines.join('  |  ');

    info.append(titleLine, metaEl, paramsEl);

    const controls = document.createElement('div');
    controls.className = 'rule-controls';

    if (!group.isGlobal && group.entries.length === 1) {
      controls.appendChild(
        createButton('Customize', 'btn sm', () => {
          const existing = currentConfig.customRules.find(
            (r) => Array.isArray(r.overridePresetIds) && r.overridePresetIds.includes(group.id)
          );
          if (existing) {
            openRuleForEdit(existing);
            return;
          }
          const entry = group.entries[0];
          draft.editingRuleId = null;
          draft.params = [...entry.params];
          draft.overridePresetIds = [group.id];
          draft.presetImported = true;

          ruleNameInput.value = `${group.name} (custom)`;
          ruleDomainsInput.value = entry.domains.join(', ');
          rulePathInput.value = entry.pathFilter || '';
          ruleParamInput.value = '';
          saveRuleBtn.textContent = 'Save as custom rule';
          cancelEditBtn.style.display = 'inline-flex';
          renderParamTags();
          showToast(`Imported all ${group.name} parameters. Click × to remove any.`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        })
      );
    }

    controls.appendChild(
      createButton(isActive ? 'Disable' : 'Enable', `btn sm${isActive ? '' : ' primary'}`, async () => {
        const resp = await sendBg({ action: 'togglePreset', presetId: group.id, enabled: !isActive });
        if (resp.status === 'ok' && resp.config) {
          acceptConfig(resp);
          showToast(`${group.name} ${!isActive ? 'enabled' : 'disabled'}`);
        } else showToast(resp.error || 'Action failed');
      })
    );

    row.append(info, controls);
    presetRulesList.appendChild(row);
  }
}

function renderAll() {
  const count = currentConfig.clearUrls.length;
  document.getElementById('source-count').textContent = count ? `${count} site rules loaded` : 'Not loaded';
  document.getElementById('source-current').hidden = count === 0;
  document.getElementById('source-list').textContent = describeSource(currentConfig.clearUrls).join('\n');
  sourceRemove.hidden = count === 0;
  sourceAuto.checked = currentConfig.autoUpdate;
  renderSummary();
  renderTester();
  renderParamTags();
  renderCustomRules();
  renderWhitelist();
  renderPresets();
}

// ===== Event Bindings =====

addParamBtn.addEventListener('click', () => {
  commitParamInput();
  ruleParamInput.focus();
});

ruleParamInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ',' || e.key === '，' || e.key === ';' || e.key === ' ') {
    if (ruleParamInput.value.trim()) {
      e.preventDefault();
      commitParamInput();
    } else if (e.key !== 'Enter') {
      e.preventDefault();
    }
  }
});

ruleParamInput.addEventListener('paste', (e) => {
  const pasted = e.clipboardData && e.clipboardData.getData('text');
  if (pasted && /[\s,，;；&]/.test(pasted)) {
    e.preventDefault();
    addDraftParamsFromRaw(`${ruleParamInput.value} ${pasted}`);
    ruleParamInput.value = '';
  }
});

ruleDomainsInput.addEventListener('input', renderParamTags);
rulePathInput.addEventListener('input', renderParamTags);

// Import matching built-in parameters when a new rule domain loses focus
ruleDomainsInput.addEventListener('blur', () => {
  if (draft.editingRuleId) return;
  const domainKey = normalizeDomainList(ruleDomainsInput.value).sort().join(',');
  if (!domainKey || domainKey === draft.lastAutoImportedDomainKey) return;
  if (draft.params.length === 0) {
    const count = importMatchedPresetsIntoDraft({ silent: false, fillPathIfEmpty: true });
    if (count > 0) draft.lastAutoImportedDomainKey = domainKey;
  }
});

importPresetBtn.addEventListener('click', () => {
  importMatchedPresetsIntoDraft({ silent: false, fillPathIfEmpty: true });
});

clearParamsBtn.addEventListener('click', () => {
  draft.params = [];
  renderParamTags();
});

fillSampleBtn.addEventListener('click', () => {
  testerInput.value = SAMPLE_URL;
  renderTester();
});

testerInput.addEventListener('input', renderTester);

saveRuleBtn.addEventListener('click', async () => {
  commitParamInput();

  if (draft.params.length === 0) {
    showToast('Add at least one parameter to remove');
    ruleParamInput.focus();
    return;
  }

  let domains;
  try {
    domains = normalizeDomainList(ruleDomainsInput.value, true);
  } catch (error) {
    showToast(error.message);
    ruleDomainsInput.focus();
    return;
  }
  const pathFilter = normalizePathFilter(rulePathInput.value);
  const name = ruleNameInput.value.trim() || (domains.length > 0 ? domains.join(', ') : 'Custom global rule');
  const params = [...draft.params];

  // Keep only overrides that still match the final domain and path
  const validMatchedIds = new Set(findMatchingSitePresets(domains, pathFilter).map((m) => m.id));
  const overridePresetIds = draft.overridePresetIds.filter((id) => validMatchedIds.has(id));
  const presetImported = Boolean(draft.presetImported || overridePresetIds.length > 0);

  const next = structuredClone(currentConfig);
  if (draft.editingRuleId) {
    const target = next.customRules.find((r) => r.id === draft.editingRuleId);
    if (!target) {
      showToast('This rule was deleted. Add it again.');
      return;
    }
    Object.assign(target, { name, domains, pathFilter, params, overridePresetIds, presetImported });
    if (await saveFullConfig(next, 'Rule updated')) resetRuleForm();
    return;
  }

  const scopeKey = ruleScopeKey(domains, pathFilter);
  const existing = next.customRules.find((r) => ruleScopeKey(r.domains, r.pathFilter) === scopeKey);
  if (existing) {
    const beforeCount = existing.params.length;
    existing.params = [...new Set([...existing.params, ...params])];
    existing.enabled = true;
    existing.overridePresetIds = [...new Set([...(existing.overridePresetIds || []), ...overridePresetIds])];
    existing.presetImported = Boolean(existing.presetImported || presetImported);
    if (ruleNameInput.value.trim()) existing.name = ruleNameInput.value.trim();

    const addedCount = existing.params.length - beforeCount;
    if (await saveFullConfig(
      next,
      addedCount > 0
        ? `Added ${addedCount} parameters to ${existing.name} (${existing.params.length} total)`
        : `Parameter already exists in ${existing.name}`
    )) resetRuleForm();
    return;
  }

  next.customRules.unshift({
    id: `custom-${Date.now()}`,
    name,
    enabled: true,
    domains,
    pathFilter,
    params,
    overridePresetIds,
    presetImported
  });
  if (await saveFullConfig(next, 'Custom rule added')) resetRuleForm();
});

cancelEditBtn.addEventListener('click', resetRuleForm);

function handleAddWhitelist() {
  const domain = normalizeDomain(whitelistInput.value);
  if (!domain) {
    showToast('Enter a valid domain, such as docs.google.com');
    whitelistInput.focus();
    return;
  }
  if (currentConfig.whitelistDomains.includes(domain)) {
    showToast(`${domain} is already allowlisted`);
    whitelistInput.value = '';
    return;
  }
  const next = structuredClone(currentConfig);
  next.whitelistDomains.push(domain);
  whitelistInput.value = '';
  saveFullConfig(next, `${domain} added to allowlist`);
}

addWhitelistBtn.addEventListener('click', handleAddWhitelist);
whitelistInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleAddWhitelist();
});

exportBtn.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(currentConfig, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pure-url-config.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Configuration exported');
});

importBtn.addEventListener('click', () => importFile.click());
importFile.addEventListener('change', async () => {
  const file = importFile.files && importFile.files[0];
  importFile.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed?.customRules) && !Array.isArray(parsed?.whitelistDomains) &&
        !Array.isArray(parsed?.disabledPresets) && typeof parsed?.enabled !== 'boolean') {
      throw new Error('Choose a configuration exported by PureURL');
    }
    if (parsed.customRules?.some(rule => rule?.domains === undefined)) {
      throw new Error('Custom rules need domains. Use an empty array for all sites.');
    }
    await saveFullConfig(normalizeConfig({
      clearUrls: currentConfig.clearUrls, autoUpdate: currentConfig.autoUpdate, ...parsed
    }), 'Configuration imported');
  } catch (error) {
    showToast('Import failed:' + error.message);
  }
});

resetBtn.addEventListener('click', () => {
  resetRuleForm();
  saveFullConfig(structuredClone(DEFAULT_CONFIG), 'Default configuration restored');
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.pureUrlConfig) {
    refreshConfig();
  }
});

async function refreshConfig() {
  const resp = await sendBg({ action: 'getConfig' });
  if (resp.status === 'ok') acceptConfig(resp);
  else showToast(resp.error || 'Failed to load configuration');
}

document.addEventListener('DOMContentLoaded', refreshConfig);

// ClearURLs rules are replaced as a separate source and previewed before import.
const sourceFile = document.getElementById('source-file');
const sourcePreview = document.getElementById('source-preview');
const sourceRemove = document.getElementById('source-remove');
let pendingSource = null;

function cancelSource() {
  pendingSource = null;
  sourcePreview.hidden = true;
}

function describeSource(rules) {
  return rules.map(rule => rule.domains.join(', ') + '  →  ' + rule.params.join(', '));
}

function previewSource(data) {
  const { rules, skipped } = ClearUrlsImport.convert(data);
  const count = rules.reduce((n, rule) => n + rule.params.length, 0);
  document.getElementById('source-summary').textContent =
    `${rules.length} site rules ready, ${count} parameters total`;
  document.getElementById('source-details').textContent = [
    ...describeSource(rules),
    '', 'Skipped or partially converted', ...skipped
  ].join('\n');
  pendingSource = rules;
  sourcePreview.hidden = false;
}

document.getElementById('source-file-btn').addEventListener('click', () => sourceFile.click());
sourceFile.addEventListener('change', async () => {
  const file = sourceFile.files[0];
  sourceFile.value = '';
  if (!file) return;
  cancelSource();
  try {
    if (file.size > 2 * 1024 * 1024) throw new Error('Rule file exceeds 2 MB');
    previewSource(JSON.parse(await file.text()));
  } catch (error) {
    showToast('Read failed:' + error.message);
  }
});

document.getElementById('source-cancel').addEventListener('click', cancelSource);
document.getElementById('source-apply').addEventListener('click', async () => {
  if (!pendingSource) return;
  if (await saveFullConfig({ ...currentConfig, autoUpdate: false, clearUrls: pendingSource }, 'ClearURLs rules applied')) cancelSource();
});
sourceRemove.addEventListener('click', async () => {
  if (await saveFullConfig({ ...currentConfig, autoUpdate: false, clearUrls: [] }, 'ClearURLs rules removed')) cancelSource();
});

const sourceAuto = document.getElementById('source-auto');
const sourceRefresh = document.getElementById('source-refresh');

async function renderSourceStatus() {
  const { clearUrlsStatus: status } = await chrome.storage.local.get('clearUrlsStatus');
  const last = status?.successAt ? 'Last official sync: ' + new Date(status.successAt).toLocaleString() : 'Official rules not synced yet';
  document.getElementById('source-status').textContent =
    status?.error ? last + ' · Update failed. Existing rules kept.' + status.error : last;
}

sourceAuto.addEventListener('change', async () => {
  const autoUpdate = sourceAuto.checked;
  if (await saveFullConfig({ ...currentConfig, autoUpdate }, autoUpdate ? 'Auto-update enabled' : 'Auto-update paused')) {
    if (autoUpdate) sourceRefresh.click();
  }
});

sourceRefresh.addEventListener('click', async () => {
  sourceRefresh.disabled = true;
  sourceRefresh.textContent = 'Updating…';
  const resp = await sendBg({ action: 'refreshSource' });
  sourceRefresh.disabled = false;
  sourceRefresh.textContent = 'Update now';
  showToast(resp.status === 'ok' ? 'Official rules synced' : resp.error || 'Update failed');
  await renderSourceStatus();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.clearUrlsStatus) renderSourceStatus();
});
renderSourceStatus();
