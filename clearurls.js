// 只解析已知的域名模板和字面参数，绝不执行规则源提供的正则或重定向。
((root) => {
  const domainPrefix = String.raw`^https?:\/\/(?:[a-z0-9-]+\.)*?`;
  const { normalizeDomain } = root.PureUrlRules;

  function parseDomains(pattern) {
    if (typeof pattern !== 'string' || !pattern.startsWith(domainPrefix)) return [];
    const body = pattern.slice(domainPrefix.length).replace(/\\([.-])/g, '$1');
    const alternatives = /^([a-z0-9.-]*)\(([a-z0-9.|-]+)\)$/i.exec(body);
    const domains = alternatives
      ? alternatives[2].split('|').map(part => alternatives[1] + part)
      : [body];
    if (domains.length > 12 || !domains.every(domain =>
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain) && normalizeDomain(domain) === domain.toLowerCase()
    )) return [];
    return domains.map(domain => domain.toLowerCase());
  }

  function convert(data) {
    const providers = data?.providers;
    if (!providers || typeof providers !== 'object' || Array.isArray(providers)) {
      throw new Error('Choose a ClearURLs data.min.json rule file');
    }
    const entries = Object.entries(providers);
    if (entries.length > 1000) throw new Error('Rule source is too large');
    const rules = [];
    const skipped = [];
    for (const [name, provider] of entries) {
      const skip = reason => skipped.push(name + ' · ' + reason);
      if (!Array.isArray(provider?.rules) || !provider.rules.length) {
        skip('No query parameter rules');
        continue;
      }
      if (provider.completeProvider || provider.forceRedirection ||
          ['exceptions', 'redirections'].some(k => provider[k] != null &&
            (!Array.isArray(provider[k]) || provider[k].length))) {
        skip('Contains exceptions, blocks or redirects');
        continue;
      }
      const domains = parseDomains(provider.urlPattern);
      if (!domains.length) {
        skip('Domain or path expression is not supported');
        continue;
      }
      const params = [...new Set(provider.rules.filter(p =>
        typeof p === 'string' && /^[a-z0-9_-]{1,128}$/i.test(p)))];
      if (params.length < provider.rules.length) skip('Complex or duplicate parameters were skipped');
      if (params.length) rules.push({ domains, params });
    }
    if (!rules.length) throw new Error('没有可转换的站点规则，原配置未改动');
    return { rules, skipped };
  }

  root.ClearUrlsImport = { convert };
})(globalThis);
