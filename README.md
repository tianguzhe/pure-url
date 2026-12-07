# PureURL · 链接净化

一个轻量的 Chrome 扩展（Manifest V3）：基于 Chrome 原生 `declarativeNetRequest` 网络层规则，**按不同网站精确匹配**移除 URL 追踪参数，避免全局误删导致页面报错。

## 功能特性

- **网络层原生清理，零页面注入**：使用 `declarativeNetRequest` (`queryTransform.removeParams`) 仅作用于 `main_frame` 主页面跳转，不触碰 API/XHR/登录回调子请求，性能零损耗。
- **分站点精确防误伤**：
  - **Google 搜索**（`/search?`）：移除 `oq`、`gs_lcrp`、`sourceid`、`source`、`ie`、`rlz`、`ei`、`ved`、`sca_esv` 等遥测参数，完整保留 `q`、`udm`、`tbm`、`start`、`tbs`、`hl` 等搜索与筛选功能。
  - **YouTube**、**Bilibili (B站)**、**X / Twitter**（仅 `/status/`）、**Amazon**、**淘宝 / 天猫**、**京东**、**知乎**、**小红书**（明确保留 `xsec_token` 防止笔记打不开）、**Bing / 百度搜索**。
  - **通用广告归因**：全站移除行业通用的 `utm_*`、`fbclid`、`gclid`、`msclkid`、`yclid`、`mc_cid` 等纯统计参数。
- **弹窗实时参数检查器**：点开扩展即可看到当前网页 URL 的全部查询参数，点击任意参数即可一键加入或移出「当前站点专属规则」，并支持一键放行当前域名、立即净化当前页与复制干净链接。
- **右键净化复制**：在任意网页或链接上右键选择「复制净化后的链接」，自动剥离追踪参数并复制到剪贴板。
- **独立规则管理页**：支持新增/编辑自定义分站点规则（可同时限定域名与路径特征）、域名白名单管理、实时链接测试器以及 JSON 导入导出。
- **角标自动计数 & 快捷键**：通过 Chrome 原生 `displayActionCountAsBadgeText` 在工具栏角标展示当前标签页清理次数；支持在 `chrome://extensions/shortcuts` 配置快捷键一键启停。

## 安装使用

1. 在 Chrome 地址栏打开 `chrome://extensions/`。
2. 开启右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择本项目目录 `pure-url` 即可。
