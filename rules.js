((root) => {
  const PRESET_GROUPS = [
    {
      id: 'global_utm',
      name: 'Ad tracking',
      badge: 'All sites',
      description: 'Common ad and attribution parameters such as utm_*, fbclid and gclid.',
      keepNote: 'Only removes analytics attribution parameters',
      isGlobal: true,
      entries: [
        {
          domains: [],
          pathFilter: '',
          params: [
            'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
            'utm_source_platform', 'utm_creative_format', 'utm_marketing_tactic',
            'utm_id', 'utm_name', 'utm_reader', 'utm_viz_id', 'utm_pubreferrer', 'utm_swu',
            'fbclid', 'gclid', 'gbraid', 'wbraid', 'dclid', 'gclsrc',
            'msclkid', 'yclid', 'twclid', 'ttclid', 'li_fat_id', 'epik',
            'mc_cid', 'mc_eid', 'igshid', 'igsh',
            '_hsenc', '_hsmi', 'mkt_tok', 'vero_id', 'oly_enc_id', 'oly_anon_id',
            '__s', 'wickedid',
            'pk_campaign', 'pk_kwd', 'pk_source', 'pk_medium', 'pk_content',
            'mtm_campaign', 'mtm_keyword', 'mtm_source', 'mtm_medium', 'mtm_content'
          ]
        }
      ]
    },
    {
      id: 'google_search',
      name: 'Google Search',
      badge: 'Google',
      description: 'Removes Google Search telemetry parameters.',
      keepNote: 'Keeps q, udm, tbm, start, tbs, hl and lr search filters',
      entries: [
        {
          domains: [
            'google.com', 'google.com.hk', 'google.co.jp', 'google.com.tw',
            'google.co.uk', 'google.de', 'google.fr', 'google.ca',
            'google.com.au', 'google.com.sg', 'google.co.kr'
          ],
          pathFilter: '/search?',
          params: [
            'oq', 'gs_lcrp', 'gs_l', 'gs_lp', 'gs_ssp', 'sourceid', 'source',
            'ie', 'oe', 'rlz', 'ei', 'ved', 'uact',
            'sca_esv', 'sxsrf', 'sclient', 'bih', 'biw', 'dpr',
            'aqs', 'iflsig', 'sei', 'opi', 'pq', 'psi'
          ]
        }
      ]
    },
    {
      id: 'youtube',
      name: 'YouTube',
      badge: 'Video',
      description: 'Removes YouTube sharing and recommendation trackers.',
      keepNote: 'Keeps v, list, index, t and search_query',
      entries: [
        {
          domains: ['youtube.com', 'youtu.be', 'music.youtube.com'],
          pathFilter: '',
          params: ['si', 'pp', 'feature', 'kw', 'ab_channel']
        }
      ]
    },
    {
      id: 'bilibili',
      name: 'Bilibili',
      badge: 'Video',
      description: 'Removes Bilibili sharing, fingerprinting and analytics parameters.',
      keepNote: 'Keeps p, t, bvid, keyword, page and order',
      entries: [
        {
          domains: ['bilibili.com'],
          pathFilter: '',
          params: [
            'spm_id_from', 'vd_source', 'from_spmid', 'buvid', 'is_story_h5',
            'plat_id', 'share_from', 'share_medium', 'share_plat',
            'share_session_id', 'share_source', 'share_tag', 'share_times',
            'bbid', 'unique_k', 'vt', 'seid', 'launch_id', 'csource', 'c_source'
          ]
        }
      ]
    },
    {
      id: 'twitter_x',
      name: 'X / Twitter',
      badge: 'Social',
      description: 'Removes sharing trackers on tweet detail pages only (/status/).',
      keepNote: 'Search and other routes are left untouched',
      entries: [
        {
          domains: ['x.com', 'twitter.com'],
          pathFilter: '/status/',
          params: ['s', 't', 'ref_src', 'ref_url', 'src', 'cn', 'ref_camp']
        }
      ]
    },
    {
      id: 'amazon',
      name: 'Amazon',
      badge: 'Shopping',
      description: 'Removes Amazon product recommendation and ad attribution parameters.',
      keepNote: 'Keeps th, psc and variant parameters',
      entries: [
        {
          domains: [
            'amazon.com', 'amazon.co.jp', 'amazon.co.uk',
            'amazon.de', 'amazon.ca', 'amazon.fr', 'amazon.cn'
          ],
          pathFilter: '',
          params: [
            'pd_rd_r', 'pd_rd_w', 'pd_rd_wg',
            'pf_rd_i', 'pf_rd_m', 'pf_rd_p', 'pf_rd_r', 'pf_rd_s', 'pf_rd_t',
            'qid', 'sr', 'crid', 'sprefix', 'dib', 'dib_tag',
            'linkCode', 'linkId', 'ref_', 'content-id',
            'hvadid', 'hvdev', 'hvlocphy', 'hvnetw', 'hvpos', 'hvqmt', 'hvrand', 'hvtargid', 'hydadcr'
          ]
        }
      ]
    },
    {
      id: 'taobao_tmall',
      name: 'Taobao / Tmall',
      badge: 'Shopping',
      description: 'Removes Taobao tracking and promotion parameters such as spm and scm.',
      keepNote: 'Keeps id, skuId, q, page and product parameters',
      entries: [
        {
          domains: ['taobao.com', 'tmall.com'],
          pathFilter: '',
          params: [
            'spm', 'scm', 'pvid', 'utparam', 'abbucket', 'ns', 'rn',
            'xxc', 'priceTId', 'ali_trackid', 'bxsign', 'tkFlag', 'union_lens', 'mi_id'
          ]
        }
      ]
    },
    {
      id: 'jd',
      name: 'JD',
      badge: 'Shopping',
      description: 'Removes JD sharing, ad attribution and experiment parameters.',
      keepNote: 'Keeps keyword, page and sku',
      entries: [
        {
          domains: ['jd.com', 'jd.hk'],
          pathFilter: '',
          params: [
            'cu', 'utm_user', 'abt', 'gx', 'gxd', 'ad_od',
            'ev', 'jxsid', 'share_source', 'wxa_abtest'
          ]
        }
      ]
    },
    {
      id: 'zhihu',
      name: 'Zhihu',
      badge: 'Community',
      description: 'Removes Zhihu share codes and search source trackers.',
      keepNote: 'Keeps q, type and sort',
      entries: [
        {
          domains: ['zhihu.com'],
          pathFilter: '',
          params: [
            'utm_psn', 'utm_oi', 'utm_division', 'share_code', 's_r',
            'hybrid_search_source', 'hybrid_search_extra', 'search_source', 'pa_source'
          ]
        }
      ]
    },
    {
      id: 'xiaohongshu',
      name: 'Xiaohongshu',
      badge: 'Community',
      description: 'Removes sharer IDs and sharing channel parameters.',
      keepNote: 'Keeps xsec_token and xsec_source so notes open correctly',
      entries: [
        {
          domains: ['xiaohongshu.com'],
          pathFilter: '',
          params: [
            'xhsshare', 'appuid', 'apptime', 'share_id',
            'share_channel', 'author_share', 'shareRedId'
          ]
        }
      ]
    },
    {
      id: 'bing_search',
      name: 'Bing Search',
      badge: 'Search',
      description: 'Removes Bing (/search?) session and suggestion trackers.',
      keepNote: 'Keeps q, first, filters and mkt search filters',
      entries: [
        {
          domains: ['bing.com'],
          pathFilter: '/search?',
          params: [
            'form', 'FORM', 'sp', 'lq', 'pq', 'sc', 'sk',
            'cvid', 'ghsh', 'ghacc', 'ghpl', 'qs', 'pc'
          ]
        }
      ]
    },
    {
      id: 'baidu_search',
      name: 'Baidu Search',
      badge: 'Search',
      description: 'Removes Baidu (/s?) suggestion and session trackers.',
      keepNote: 'Keeps wd, pn, rn and pagination parameters',
      entries: [
        {
          domains: ['baidu.com'],
          pathFilter: '/s?',
          params: [
            'rsv_spt', 'rsv_iqid', 'issp', 'f', 'rsv_bp', 'rsv_idx',
            'ie', 'tn', 'rsv_enter', 'rsv_dl', 'rsv_sug3', 'rsv_sug1',
            'rsv_sug7', 'rsv_sug2', 'rsv_btype', 'inputT', 'rsv_sug4',
            'oq', 'rsv_pq', 'rsv_t', 'rqlang', 'rsv_sug', 'bs', 'rsv_n', 'usm'
          ]
        }
      ]
    }
  ];

  const VALID_PRESET_IDS = new Set(PRESET_GROUPS.map((g) => g.id));
  const VALID_SITE_PRESET_IDS = new Set(PRESET_GROUPS.filter((g) => !g.isGlobal).map((g) => g.id));

  const DEFAULT_CONFIG = {
    enabled: true,
    disabledPresets: [],
    whitelistDomains: [],
    autoUpdate: true,
    clearUrls: [],
    customRules: []
  };

  // ===== Normalization Helpers =====

  function normalizeDomain(raw) {
    if (typeof raw !== 'string') return '';
    let s = raw.trim().toLowerCase();
    if (!s) return '';
    s = s.replace(/^https?:\/\//, '');
    s = s.split('/')[0].split('?')[0].split('#')[0];
    s = s.replace(/:\d+$/, '');
    s = s.replace(/^\*+\./, '').replace(/^\.+|\.+$/g, '');
    if (!s || /[\s@%\\:]/.test(s)) return '';
    try {
      if (/[^\x00-\x7f]/.test(s)) s = new URL('https://' + s).hostname;
    } catch {
      return '';
    }
    if (s.length > 253 || s.split('.').some(label =>
      !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return '';
    return s;
  }

  function normalizeDomainList(list, strict = false) {
    if (strict && list !== undefined && !Array.isArray(list) && typeof list !== 'string') {
      throw new Error('域名列表格式无效');
    }
    const arr = Array.isArray(list)
      ? list
      : typeof list === 'string'
        ? list.split(/[\s,，;；]+/)
        : [];
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const d = normalizeDomain(item);
      if (strict && !d && (Array.isArray(list) || item)) {
        throw new Error('无效域名：' + item);
      }
      if (d && !seen.has(d)) {
        seen.add(d);
        out.push(d);
      }
    }
    if (strict && typeof list === 'string' && list.trim() && !out.length) {
      throw new Error('请填写有效域名或留空');
    }
    return out;
  }

  function normalizeParamList(list) {
    const arr = Array.isArray(list)
      ? list
      : typeof list === 'string'
        ? list.split(/[\s,，;；&]+/)
        : [];
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      if (typeof item !== 'string') continue;
      const p = item.trim().replace(/^[?&]+/, '').split('=')[0].trim();
      if (p && !seen.has(p)) {
        seen.add(p);
        out.push(p);
      }
    }
    return out;
  }

  function normalizePathFilter(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    // Chrome DNR urlFilter 仅允许 ASCII，非 ASCII 自动进行 URI 编码
    try {
      return /^[\x20-\x7e]+$/.test(trimmed) ? trimmed : encodeURI(trimmed);
    } catch (_) {
      return '';
    }
  }

  function ruleScopeKey(domains, pathFilter = '') {
    const sorted = [...new Set(normalizeDomainList(domains))].sort();
    return `${sorted.join(',')}||${normalizePathFilter(pathFilter)}`;
  }

  function normalizeCustomRule(raw, idx = 0) {
    if (!raw || typeof raw !== 'object') return null;
    const params = normalizeParamList(raw.params);
    if (params.length === 0) return null;

    const domains = normalizeDomainList(raw.domains, true);
    const pathFilter = normalizePathFilter(raw.pathFilter);
    const overridePresetIds = Array.isArray(raw.overridePresetIds)
      ? [...new Set(raw.overridePresetIds.filter((id) => VALID_SITE_PRESET_IDS.has(id)))]
      : [];
    const presetImported = Boolean(raw.presetImported || overridePresetIds.length > 0);
    const id = typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `custom-${Date.now()}-${idx}`;
    const name = typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : (domains.length > 0 ? domains.join(', ') : 'Custom global rule');

    return {
      id,
      name,
      enabled: raw.enabled !== false,
      domains,
      pathFilter,
      params,
      overridePresetIds,
      presetImported
    };
  }

  function normalizeConfig(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const disabledPresets = Array.isArray(src.disabledPresets)
      ? [...new Set(src.disabledPresets.filter((id) => VALID_PRESET_IDS.has(id)))]
      : [];
    const whitelistDomains = normalizeDomainList(src.whitelistDomains, true);
    const clearUrls = Array.isArray(src.clearUrls) ? src.clearUrls.map(entry => {
      const domains = normalizeDomainList(entry?.domains, true);
      const params = normalizeParamList(entry?.params);
      if (!domains.length || !params.length) throw new Error('ClearURLs rules need domains and parameters');
      return { domains, params };
    }) : [];
    const customRules = Array.isArray(src.customRules)
      ? src.customRules.map((r, i) => normalizeCustomRule(r, i)).filter(Boolean)
      : [];

    return {
      enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_CONFIG.enabled,
      disabledPresets,
      whitelistDomains,
      autoUpdate: src.autoUpdate !== false,
      clearUrls,
      customRules
    };
  }

  // ===== Domain & Path Matching =====

  function domainMatches(hostname, pattern) {
    if (!hostname || !pattern) return false;
    const h = hostname.toLowerCase();
    const p = pattern.toLowerCase();
    return h === p || h.endsWith(`.${p}`);
  }

  function isHostWhitelisted(hostname, whitelistDomains) {
    return Boolean(
      hostname &&
      Array.isArray(whitelistDomains) &&
      whitelistDomains.some((w) => domainMatches(hostname, w))
    );
  }

  // 只从路径开始匹配。末尾的 ? 表示路径结束并紧跟查询串。
  function pathPattern(filter) {
    const literal = filter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const exact = filter.endsWith('?') && filter.startsWith('/');
    const prefix = exact ? '' : filter.startsWith('/') ? '(/[^?#]*)?' : '/[^?#]*';
    return '^https?://[^/?#]+' + prefix + literal;
  }

  function pathMatches(urlObj, pathFilter) {
    if (!pathFilter) return true;
    return !!urlObj && new RegExp(pathPattern(pathFilter)).test(urlObj.href);
  }

  function ruleMatchesUrl(rule, hostname, urlObj, { requireDomains = false } = {}) {
    if (!rule) return false;
    const domains = rule.domains || [];
    if (requireDomains && domains.length === 0) return false;
    const domainOk = domains.length === 0 || domains.some((d) => domainMatches(hostname, d));
    return domainOk && pathMatches(urlObj, rule.pathFilter);
  }

  function isQuickSiteRule(rule, hostname) {
    return rule.enabled && rule.domains.length === 1 &&
      rule.domains[0] === hostname && !rule.pathFilter && !rule.presetImported;
  }

  function intersectDomainLists(domainsA, domainsB) {
    if (domainsA.length === 0) return [...domainsB];
    if (domainsB.length === 0) return [...domainsA];
    const result = new Set();
    for (const a of domainsA) {
      if (domainsB.some((b) => domainMatches(a, b))) result.add(a);
    }
    for (const b of domainsB) {
      if (domainsA.some((a) => domainMatches(b, a))) result.add(b);
    }
    return [...result].sort();
  }

  function domainSetCoveredBy(domainsA, domainsB) {
    if (domainsB.length === 0) return true;
    if (domainsA.length === 0) return false;
    return domainsA.every((a) => domainsB.some((b) => domainMatches(a, b)));
  }

  function pathCoveredBy(pathA, pathB) {
    if (!pathB) return true;
    if (!pathA) return false;
    if (pathB.startsWith('/') && pathB.endsWith('?')) return pathA.startsWith(pathB);
    return pathA.includes(pathB);
  }

  function resolveDomainCondition(ruleDomains, whitelistDomains) {
    const wl = normalizeDomainList(whitelistDomains);
    const domains = normalizeDomainList(ruleDomains);

    if (domains.length === 0) {
      return {
        skip: false,
        requestDomains: null,
        excludedRequestDomains: wl.length > 0 ? wl : null
      };
    }

    const activeDomains = domains.filter((d) => !wl.some((w) => domainMatches(d, w)));
    if (activeDomains.length === 0) {
      return { skip: true, requestDomains: null, excludedRequestDomains: null };
    }

    const subExclusions = wl.filter((w) =>
      activeDomains.some((d) => w !== d && domainMatches(w, d))
    );

    return {
      skip: false,
      requestDomains: activeDomains,
      excludedRequestDomains: subExclusions.length > 0 ? subExclusions : null
    };
  }

  function findMatchingSitePresets(domainsInput, pathFilterInput = '') {
    const domains = normalizeDomainList(domainsInput);
    if (domains.length === 0) return [];
    const pathFilter = normalizePathFilter(pathFilterInput);

    const matched = [];
    for (const group of PRESET_GROUPS) {
      if (group.isGlobal) continue;
      const matchedParams = new Set();
      const matchedPaths = new Set();
      let hit = false;

      for (const entry of group.entries) {
        if (intersectDomainLists(domains, entry.domains).length === 0) continue;
        if (pathFilter && entry.pathFilter) {
          if (!pathFilter.includes(entry.pathFilter) && !entry.pathFilter.includes(pathFilter)) {
            continue;
          }
        }
        hit = true;
        if (entry.pathFilter) matchedPaths.add(entry.pathFilter);
        for (const p of entry.params) matchedParams.add(p);
      }

      if (hit) {
        matched.push({
          id: group.id,
          name: group.name,
          params: [...matchedParams],
          pathFilters: [...matchedPaths]
        });
      }
    }
    return matched;
  }

  // ===== DNR Compilation Pipeline =====

  function collectEffectiveEntries(config) {
    const disabledSet = new Set(config.disabledPresets);
    const rawEntries = [];

    for (const group of PRESET_GROUPS) {
      if (disabledSet.has(group.id)) continue;
      for (const entry of group.entries) {
        const params = normalizeParamList(entry.params);
        if (params.length === 0) continue;
        rawEntries.push({
          kind: 'preset',
          presetId: group.id,
          overridePresetIds: [],
          domains: normalizeDomainList(entry.domains).sort(),
          pathFilter: normalizePathFilter(entry.pathFilter),
          params
        });
      }
    }

    for (const rule of config.customRules) {
      if (!rule.enabled) continue;
      const params = normalizeParamList(rule.params);
      if (params.length === 0) continue;
      rawEntries.push({
        kind: 'custom',
        presetId: null,
        overridePresetIds: Array.isArray(rule.overridePresetIds) ? rule.overridePresetIds : [],
        domains: normalizeDomainList(rule.domains).sort(),
        pathFilter: normalizePathFilter(rule.pathFilter),
        params
      });
    }

    for (const entry of config.clearUrls) {
      rawEntries.push({ kind: 'custom', domains: entry.domains, params: entry.params,
        pathFilter: '', overridePresetIds: [] });
    }

    // 被自定义规则完整覆盖并声明覆写的预设项直接移除
    return rawEntries.filter((entry) => {
      if (entry.kind !== 'preset') return true;
      return !rawEntries.some(
        (other) =>
          other.kind === 'custom' &&
          other.overridePresetIds.includes(entry.presetId) &&
          domainSetCoveredBy(entry.domains, other.domains) &&
          pathCoveredBy(entry.pathFilter, other.pathFilter)
      );
    });
  }

  function createBucketMap(entries) {
    const bucketMap = new Map();
    const getOrCreate = (domains, pathFilter) => {
      const sortedDomains = [...new Set(domains)].sort();
      const key = `${sortedDomains.join(',')}||${pathFilter}`;
      let bucket = bucketMap.get(key);
      if (!bucket) {
        bucket = {
          domains: sortedDomains,
          pathFilter,
          entries: [],
          params: new Set()
        };
        bucketMap.set(key, bucket);
      }
      return bucket;
    };

    for (const entry of entries) {
      getOrCreate(entry.domains, entry.pathFilter).entries.push(entry);
    }
    return { bucketMap, getOrCreate };
  }

  function synthesizeIntersectionBuckets(bucketMap, getOrCreate) {
    const initial = [...bucketMap.values()];
    for (let i = 0; i < initial.length; i++) {
      for (let j = i + 1; j < initial.length; j++) {
        const a = initial[i];
        const b = initial[j];
        const interDomains = intersectDomainLists(a.domains, b.domains);
        if (a.domains.length > 0 && b.domains.length > 0 && interDomains.length === 0) {
          continue;
        }

        let interPath = '';
        if (a.pathFilter && b.pathFilter) {
          if (pathCoveredBy(a.pathFilter, b.pathFilter)) interPath = a.pathFilter;
          else if (pathCoveredBy(b.pathFilter, a.pathFilter)) interPath = b.pathFilter;
          else continue;
        } else {
          interPath = a.pathFilter || b.pathFilter;
        }

        getOrCreate(interDomains, interPath);
      }
    }
  }

  function propagateSupersetParamsAndComputePriorities(buckets) {
    const supersets = buckets.map(() => []);

    for (let i = 0; i < buckets.length; i++) {
      const target = buckets[i];
      const matching = [...target.entries];
      for (let j = 0; j < buckets.length; j++) {
        if (i === j) continue;
        const source = buckets[j];
        if (
          domainSetCoveredBy(target.domains, source.domains) &&
          pathCoveredBy(target.pathFilter, source.pathFilter)
        ) {
          matching.push(...source.entries);
          const reverseCovered =
            domainSetCoveredBy(source.domains, target.domains) &&
            pathCoveredBy(source.pathFilter, target.pathFilter);
          if (!reverseCovered) {
            supersets[i].push(j);
          }
        }
      }

      // 按来源合并原始条目。父级已展开的参数可能含有本站明确覆写的预设。
      const overrides = new Set(matching.flatMap(entry => entry.overridePresetIds));
      for (const entry of matching) {
        if (entry.kind === 'preset' && overrides.has(entry.presetId)) continue;
        for (const param of entry.params) target.params.add(param);
      }
    }

    const depthMemo = new Array(buckets.length).fill(0);
    const visiting = new Set();
    const getDepth = (idx) => {
      if (depthMemo[idx] > 0) return depthMemo[idx];
      if (visiting.has(idx)) return 1;
      visiting.add(idx);
      let maxParent = 0;
      for (const parentIdx of supersets[idx]) {
        const d = getDepth(parentIdx);
        if (d > maxParent) maxParent = d;
      }
      visiting.delete(idx);
      depthMemo[idx] = maxParent + 1;
      return depthMemo[idx];
    };

    return buckets.map((_, idx) => getDepth(idx));
  }

  function buildDnrRules(rawConfig) {
    const config = normalizeConfig(rawConfig);
    if (!config.enabled) return [];

    const effectiveEntries = collectEffectiveEntries(config);
    const { bucketMap, getOrCreate } = createBucketMap(effectiveEntries);
    synthesizeIntersectionBuckets(bucketMap, getOrCreate);

    const allBuckets = [...bucketMap.values()];
    const priorities = propagateSupersetParamsAndComputePriorities(allBuckets);

    const dnrRules = [];
    let nextId = 1;

    for (let i = 0; i < allBuckets.length; i++) {
      const bucket = allBuckets[i];
      const removeParams = [...bucket.params];
      if (removeParams.length === 0) continue;

      const resolved = resolveDomainCondition(bucket.domains, config.whitelistDomains);
      if (resolved.skip) continue;

      const condition = { resourceTypes: ['main_frame'] };
      if (bucket.pathFilter) {
        condition.regexFilter = pathPattern(bucket.pathFilter);
        condition.isUrlFilterCaseSensitive = true;
      }
      if (resolved.requestDomains) condition.requestDomains = resolved.requestDomains;
      if (resolved.excludedRequestDomains) condition.excludedRequestDomains = resolved.excludedRequestDomains;

      dnrRules.push({
        id: nextId++,
        priority: priorities[i],
        action: {
          type: 'redirect',
          redirect: {
            transform: {
              queryTransform: { removeParams }
            }
          }
        },
        condition
      });
    }

    return dnrRules;
  }

  // ===== Pure URL Cleaner (Popup / Options Tester / Context Menu) =====

  function cleanUrl(rawUrl, rawConfig, { ignoreGlobalToggle = false } = {}) {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      return { ok: false, error: 'Invalid URL' };
    }
    let urlObj;
    try {
      urlObj = new URL(rawUrl.trim());
    } catch (_) {
      return { ok: false, error: 'Unable to parse this URL' };
    }
    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
      return { ok: false, error: 'Only http/https URLs are supported', unsupported: true };
    }

    const config = normalizeConfig(rawConfig);
    const hostname = urlObj.hostname.toLowerCase();
    const whitelisted = isHostWhitelisted(hostname, config.whitelistDomains);
    const disabledSet = new Set(config.disabledPresets);

    const paramRuleMap = new Map();
    const matchedRules = new Set();

    if ((ignoreGlobalToggle || config.enabled) && !whitelisted) {
      const overriddenPresetIds = new Set();

      for (const rule of config.customRules) {
        if (!rule.enabled || !ruleMatchesUrl(rule, hostname, urlObj)) continue;
        for (const oid of rule.overridePresetIds || []) overriddenPresetIds.add(oid);
        for (const p of rule.params) {
          if (!paramRuleMap.has(p)) paramRuleMap.set(p, `Custom: ${rule.name}`);
        }
      }

      for (const entry of config.clearUrls) {
        if (!ruleMatchesUrl(entry, hostname, urlObj)) continue;
        for (const p of entry.params) {
          if (!paramRuleMap.has(p)) paramRuleMap.set(p, 'ClearURLs');
        }
      }

      for (const group of PRESET_GROUPS) {
        if (disabledSet.has(group.id) || overriddenPresetIds.has(group.id)) continue;
        for (const entry of group.entries) {
          if (!ruleMatchesUrl(entry, hostname, urlObj)) continue;
          for (const p of entry.params) {
            if (!paramRuleMap.has(p)) paramRuleMap.set(p, group.name);
          }
        }
      }
    }

    const removedParams = [];
    const keptParams = [];
    const keepRaw = [];
    const utmGroup = (ignoreGlobalToggle || config.enabled) && !whitelisted &&
      !disabledSet.has('global_utm') && PRESET_GROUPS.find(group => group.id === 'global_utm');
    const original = rawUrl.trim();
    const hash = original.indexOf('#');
    const beforeHash = hash < 0 ? original : original.slice(0, hash);
    const query = urlObj.search ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';

    for (const part of query ? query.split('&') : []) {
      if (!part) {
        keepRaw.push(part);
        continue;
      }
      // 使用 URLSearchParams 解码用于匹配，输出保留原始字节和无等号参数。
      const [key, value] = new URLSearchParams('?' + part).entries().next().value;
      if (utmGroup && /^utm_.+/i.test(key) && !paramRuleMap.has(key)) {
        paramRuleMap.set(key, utmGroup.name);
      }
      if (paramRuleMap.has(key)) {
        const ruleName = paramRuleMap.get(key);
        removedParams.push({ key, value, ruleName });
        matchedRules.add(ruleName);
      } else {
        keptParams.push({ key, value });
        keepRaw.push(part);
      }
    }

    let cleanedUrl = rawUrl;
    if (removedParams.length) {
      const suffix = hash < 0 ? '' : original.slice(hash);
      cleanedUrl = original.slice(0, original.indexOf('?')) +
        (keepRaw.length ? '?' + keepRaw.join('&') : '') + suffix;
    }

    return {
      ok: true,
      hostname,
      whitelisted,
      originalUrl: urlObj.toString(),
      cleanedUrl,
      changed: removedParams.length > 0,
      removedParams,
      keptParams,
      matchedRules: [...matchedRules]
    };
  }

  function getPresetParamCount(group) {
    const all = new Set();
    for (const entry of group.entries) {
      for (const p of entry.params) all.add(p);
    }
    return all.size;
  }

  const api = {
    PRESET_GROUPS,
    DEFAULT_CONFIG,
    normalizeDomain,
    normalizeDomainList,
    normalizeParamList,
    normalizePathFilter,
    normalizeCustomRule,
    normalizeConfig,
    ruleScopeKey,
    domainMatches,
    isHostWhitelisted,
    ruleMatchesUrl,
    isQuickSiteRule,
    findMatchingSitePresets,
    buildDnrRules,
    cleanUrl,
    getPresetParamCount
  };

  root.PureUrlRules = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
