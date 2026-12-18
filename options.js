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
    showToast(`保存失败：${resp.error || '请检查规则格式'}`);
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

  paramCountHint.textContent = `共 ${draft.params.length} 个参数`;
  clearParamsBtn.style.display = draft.params.length > 0 ? 'inline-flex' : 'none';

  const hasOverrides = draft.overridePresetIds.some((id) => matched.some((m) => m.id === id));
  if (matched.length > 0) {
    const names = matched.map((m) => m.name).join(' / ');
    presetMatchPill.textContent = hasOverrides ? `已带入内置：${names}` : `匹配内置：${names}`;
    presetMatchPill.classList.add('visible');
    importPresetBtn.style.display = 'inline-flex';
    importPresetBtn.textContent = hasOverrides ? '重新带入内置参数' : '带入内置参数';
  } else {
    presetMatchPill.textContent = '';
    presetMatchPill.classList.remove('visible');
    importPresetBtn.style.display = 'none';
  }

  paramTagList.innerHTML = '';
  if (draft.params.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'param-empty-hint';
    empty.textContent = '暂无参数，请在下方输入参数名添加（或先填写域名自动带入内置规则）';
    paramTagList.appendChild(empty);
    return;
  }

  for (const param of draft.params) {
    const isFromPreset = presetParamSet.has(param);
    const tag = document.createElement('span');
    tag.className = `param-tag${isFromPreset ? ' from-preset' : ''}`;
    tag.title = isFromPreset
      ? `内置预设参数：${param}（点击左上角 × 可从本站点移除）`
      : `自定义参数：${param}（点击左上角 × 删除）`;

    const removeBtn = createButton('×', 'param-tag-remove', () => {
      draft.params = draft.params.filter((p) => p !== param);
      renderParamTags();
    });
    removeBtn.setAttribute('aria-label', `删除参数 ${param}`);
    removeBtn.title = `删除 ${param}`;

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
        ? `已带入「${names}」内置参数（+${added}），可点击标签左上角 × 删减`
        : `「${names}」内置参数已在列表中`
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
  saveRuleBtn.textContent = '添加规则';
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
  saveRuleBtn.textContent = '保存修改';
  cancelEditBtn.style.display = 'inline-flex';

  // 首次编辑命中内置预设的自定义规则时，自动带入对应内置参数
  if (!draft.presetImported) {
    const importedCount = importMatchedPresetsIntoDraft({ silent: true, fillPathIfEmpty: true });
    if (importedCount > 0) {
      const names = getMatchedActivePresets(rule.domains, rulePathInput.value)
        .map((m) => m.name)
        .join('、');
      showToast(`首次编辑已自动带入「${names}」内置参数，点击标签左上角 × 即可删减`);
    }
  }

  renderParamTags();
  ruleParamInput.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== Section Renderers =====

function renderSummary() {
  const dnrCount = activeRuleCount;
  const statusText = outOfSync ? '网络规则未同步，请重新加载扩展' : currentConfig.enabled
    ? `已启用 · 当前生效 ${dnrCount} 条网络层规则`
    : '当前已暂停净化';
  summarySubtitle.textContent = `${statusText} · ${currentConfig.customRules.length} 条自定义规则 · ${currentConfig.whitelistDomains.length} 个白名单域名`;
}

function renderTester() {
  const raw = testerInput.value.trim();
  testerResult.innerHTML = '';

  if (!raw) {
    const hint = document.createElement('div');
    hint.className = 'form-hint';
    hint.textContent = '输入或粘贴任意 http/https 链接，实时查看匹配规则与净化结果。';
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
    statusSpan.textContent = `域名 ${res.hostname} 位于白名单中（不会修改链接）`;
  } else if (res.changed) {
    statusSpan.textContent = `净化完成：移除 ${res.removedParams.length} 个参数（命中：${res.matchedRules.join('、')}）`;
  } else {
    statusSpan.textContent = '无需修改：未检测到可清理追踪参数';
  }

  const copyBtn = createButton('复制结果', 'btn sm', async () => {
    try {
      await navigator.clipboard.writeText(res.cleanedUrl);
      showToast('已复制净化后的链接');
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
      t.title = `命中规则：${p.ruleName}`;
      t.textContent = `− ${p.key}`;
      tags.appendChild(t);
    }

    for (const p of res.keptParams) {
      const t = document.createElement('span');
      t.className = 'tag kept';
      t.title = `保留参数：${p.key}=${p.value}`;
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
    empty.textContent = '暂无自定义规则。你可以在上方添加，或在弹窗中点击当前网页参数一键创建。';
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
      createBadge(rule.domains.length > 0 ? rule.domains.join(', ') : '全站')
    );
    if (rule.pathFilter) titleLine.appendChild(createBadge(`路径: ${rule.pathFilter}`));
    if (rule.overridePresetIds && rule.overridePresetIds.length > 0) {
      titleLine.appendChild(createBadge('已接管内置规则'));
    }

    const paramsEl = document.createElement('div');
    paramsEl.className = 'rule-params';
    paramsEl.textContent = `移除参数 (${rule.params.length}): ${rule.params.join(', ')}`;

    info.append(titleLine, paramsEl);

    const controls = document.createElement('div');
    controls.className = 'rule-controls';
    controls.append(
      createButton(rule.enabled ? '暂停' : '启用', 'btn sm', () => {
        const next = structuredClone(currentConfig);
        const target = next.customRules.find((r) => r.id === rule.id);
        if (target) target.enabled = !target.enabled;
        saveFullConfig(next, target && target.enabled ? '已启用规则' : '已暂停规则');
      }),
      createButton('编辑', 'btn sm', () => openRuleForEdit(rule)),
      createButton('删除', 'btn sm danger', () => {
        const next = structuredClone(currentConfig);
        next.customRules = next.customRules.filter((r) => r.id !== rule.id);
        if (draft.editingRuleId === rule.id) resetRuleForm();
        saveFullConfig(next, '已删除自定义规则');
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
    empty.textContent = '暂无白名单域名。遇到容易误伤的网站可在此或弹窗中一键放行。';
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
      saveFullConfig(next, `已将 ${domain} 移出白名单`);
    });
    removeBtn.title = `移出 ${domain}`;

    tag.appendChild(removeBtn);
    whitelistTags.appendChild(tag);
  }
}

function renderPresets() {
  const disabledSet = new Set(currentConfig.disabledPresets);
  presetSummary.textContent = `${PRESET_GROUPS.length - disabledSet.size}/${PRESET_GROUPS.length} 组已启用`;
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
    titleLine.append(nameEl, createBadge(`${group.badge} · ${getPresetParamCount(group)} 个参数`));

    const metaEl = document.createElement('div');
    metaEl.className = 'rule-meta';
    metaEl.textContent = `${group.description} ${group.keepNote}。`;

    const detailLines = group.entries.map((entry) => {
      const scope = entry.domains.length > 0
        ? `${entry.domains.slice(0, 4).join(', ')}${entry.domains.length > 4 ? ` 等 ${entry.domains.length} 个域名` : ''}`
        : '全站';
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
        createButton('自定义编辑', 'btn sm', () => {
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

          ruleNameInput.value = `${group.name}（自定义）`;
          ruleDomainsInput.value = entry.domains.join(', ');
          rulePathInput.value = entry.pathFilter || '';
          ruleParamInput.value = '';
          saveRuleBtn.textContent = '保存为自定义规则';
          cancelEditBtn.style.display = 'inline-flex';
          renderParamTags();
          showToast(`已带入「${group.name}」全部参数，点击标签左上角 × 即可自由删减`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        })
      );
    }

    controls.appendChild(
      createButton(isActive ? '关闭' : '启用', `btn sm${isActive ? '' : ' primary'}`, async () => {
        const resp = await sendBg({ action: 'togglePreset', presetId: group.id, enabled: !isActive });
        if (resp.status === 'ok' && resp.config) {
          acceptConfig(resp);
          showToast(`${group.name} 已${!isActive ? '启用' : '关闭'}`);
        } else showToast(resp.error || '操作失败');
      })
    );

    row.append(info, controls);
    presetRulesList.appendChild(row);
  }
}

function renderAll() {
  const count = currentConfig.clearUrls.length;
  document.getElementById('source-count').textContent = count ? `已加载 ${count} 条站点规则` : '未加载';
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

// 新建规则时输入域名失焦且尚未添加参数 -> 自动带入匹配内置规则参数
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
    showToast('请至少添加一个要移除的参数');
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
  const name = ruleNameInput.value.trim() || (domains.length > 0 ? domains.join(', ') : '自定义全局规则');
  const params = [...draft.params];

  // 仅保留确实与最终域名/路径匹配的覆写预设 ID，避免改域名后残留过期覆写
  const validMatchedIds = new Set(findMatchingSitePresets(domains, pathFilter).map((m) => m.id));
  const overridePresetIds = draft.overridePresetIds.filter((id) => validMatchedIds.has(id));
  const presetImported = Boolean(draft.presetImported || overridePresetIds.length > 0);

  const next = structuredClone(currentConfig);
  if (draft.editingRuleId) {
    const target = next.customRules.find((r) => r.id === draft.editingRuleId);
    if (!target) {
      showToast('这条规则已被删除，请重新添加');
      return;
    }
    Object.assign(target, { name, domains, pathFilter, params, overridePresetIds, presetImported });
    if (await saveFullConfig(next, '规则已更新')) resetRuleForm();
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
        ? `已追加 ${addedCount} 个参数到「${existing.name}」（共 ${existing.params.length} 个）`
        : `参数已存在于「${existing.name}」中`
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
  if (await saveFullConfig(next, '已添加自定义规则')) resetRuleForm();
});

cancelEditBtn.addEventListener('click', resetRuleForm);

function handleAddWhitelist() {
  const domain = normalizeDomain(whitelistInput.value);
  if (!domain) {
    showToast('请输入有效域名，例如 docs.google.com');
    whitelistInput.focus();
    return;
  }
  if (currentConfig.whitelistDomains.includes(domain)) {
    showToast(`${domain} 已在白名单中`);
    whitelistInput.value = '';
    return;
  }
  const next = structuredClone(currentConfig);
  next.whitelistDomains.push(domain);
  whitelistInput.value = '';
  saveFullConfig(next, `已将 ${domain} 加入白名单`);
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
  showToast('已导出配置文件');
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
      throw new Error('请选择 PureURL 导出的配置文件');
    }
    if (parsed.customRules?.some(rule => rule?.domains === undefined)) {
      throw new Error('自定义规则缺少 domains，若需全站匹配请明确填写空数组');
    }
    await saveFullConfig(normalizeConfig({
      clearUrls: currentConfig.clearUrls, autoUpdate: currentConfig.autoUpdate, ...parsed
    }), '配置已导入并生效');
  } catch (error) {
    showToast('导入失败：' + error.message);
  }
});

resetBtn.addEventListener('click', () => {
  resetRuleForm();
  saveFullConfig(structuredClone(DEFAULT_CONFIG), '已恢复默认配置');
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.pureUrlConfig) {
    refreshConfig();
  }
});

async function refreshConfig() {
  const resp = await sendBg({ action: 'getConfig' });
  if (resp.status === 'ok') acceptConfig(resp);
  else showToast(resp.error || '读取配置失败');
}

document.addEventListener('DOMContentLoaded', refreshConfig);

// ClearURLs 只替换自己的规则集，导入前展示完整的域名和参数清单。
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
    `待应用 ${rules.length} 条站点规则，共 ${count} 个参数项`;
  document.getElementById('source-details').textContent = [
    ...describeSource(rules),
    '', '跳过或部分转换', ...skipped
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
    if (file.size > 2 * 1024 * 1024) throw new Error('规则文件超过 2 MB');
    previewSource(JSON.parse(await file.text()));
  } catch (error) {
    showToast('读取失败：' + error.message);
  }
});

document.getElementById('source-cancel').addEventListener('click', cancelSource);
document.getElementById('source-apply').addEventListener('click', async () => {
  if (!pendingSource) return;
  if (await saveFullConfig({ ...currentConfig, autoUpdate: false, clearUrls: pendingSource }, 'ClearURLs 规则已应用')) cancelSource();
});
sourceRemove.addEventListener('click', async () => {
  if (await saveFullConfig({ ...currentConfig, autoUpdate: false, clearUrls: [] }, 'ClearURLs 规则已移除')) cancelSource();
});

const sourceAuto = document.getElementById('source-auto');
const sourceRefresh = document.getElementById('source-refresh');

async function renderSourceStatus() {
  const { clearUrlsStatus: status } = await chrome.storage.local.get('clearUrlsStatus');
  const last = status?.successAt ? '上次官方同步成功于 ' + new Date(status.successAt).toLocaleString() : '尚未同步官方规则';
  document.getElementById('source-status').textContent =
    status?.error ? last + ' · 更新失败，保留原规则。' + status.error : last;
}

sourceAuto.addEventListener('change', async () => {
  const autoUpdate = sourceAuto.checked;
  if (await saveFullConfig({ ...currentConfig, autoUpdate }, autoUpdate ? '已开启自动更新' : '已暂停自动更新')) {
    if (autoUpdate) sourceRefresh.click();
  }
});

sourceRefresh.addEventListener('click', async () => {
  sourceRefresh.disabled = true;
  sourceRefresh.textContent = '正在更新…';
  const resp = await sendBg({ action: 'refreshSource' });
  sourceRefresh.disabled = false;
  sourceRefresh.textContent = '立即更新';
  showToast(resp.status === 'ok' ? '已同步官方规则' : resp.error || '更新失败');
  await renderSourceStatus();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.clearUrlsStatus) renderSourceStatus();
});
renderSourceStatus();
