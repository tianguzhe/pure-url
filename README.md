# PureURL · 链接净化

[MIT License](LICENSE) · [Privacy Policy](PRIVACY.md) · [Security Policy](SECURITY.md)

Chrome 106+ 链接净化扩展（Manifest V3）。支持内置规则、自定义站点规则和 ClearURLs 规则自动更新。

## 功能特性

- **网络请求净化**。使用 Chrome 的 `declarativeNetRequest` 在顶层页面请求发出前移除已知参数，不修改 iframe、XHR 或 API 请求。
- **站内跳转净化**。通过 `webNavigation` 监听顶层导航和 History API 更新。在允许注入且地址仍匹配的页面，按需调用 `history.replaceState` 保留路由状态，不刷新或增加历史记录。未枚举的 `utm_*` 参数在页面提交后清理，首次请求仍可能携带这些参数。
- **分站点精确防误伤**：
  - **Google 搜索**（`/search?`）：移除 `oq`、`gs_lcrp`、`sourceid`、`source`、`ie`、`rlz`、`ei`、`ved`、`sca_esv` 等遥测参数，完整保留 `q`、`udm`、`tbm`、`start`、`tbs`、`hl` 等搜索与筛选功能。
  - **YouTube**、**Bilibili (B站)**、**X / Twitter**（仅 `/status/`）、**Amazon**、**淘宝 / 天猫**、**京东**、**知乎**、**小红书**（明确保留 `xsec_token` 防止笔记打不开）、**Bing / 百度搜索**。
  - **通用广告归因**：全站移除行业通用的 `utm_*`、`fbclid`、`gclid`、`msclkid`、`yclid`、`mc_cid` 等纯统计参数。
- **弹窗实时参数检查器**：点开扩展即可看到当前网页 URL 的全部查询参数，点击参数可加入或移出本站独立规则。父域、多域名、路径限定和接管预设的规则请在设置页编辑。支持一键放行当前域名、立即净化当前页与复制干净链接。
- **右键净化复制**：在任意网页或链接上右键选择「复制净化后的链接」，自动剥离追踪参数并复制到剪贴板。
- **独立规则管理页**：支持新增/编辑自定义分站点规则（可同时限定域名与路径特征）、域名白名单管理、实时链接测试器以及 JSON 导入导出。
- **角标自动计数 & 快捷键**：通过 Chrome 原生 `displayActionCountAsBadgeText` 在工具栏角标展示当前标签页的网络规则操作次数（不统计站内脚本净化）；支持在 `chrome://extensions/shortcuts` 配置快捷键一键启停。

## ClearURLs 规则

默认首次安装时同步，此后通过 `alarms` 每天检查一次。Chrome 启动时会补查过期规则。扩展仅向 [ClearURLs 官方规则源](https://rules2.clearurls.xyz/data.minify.json) 请求规则和[校验文件](https://rules2.clearurls.xyz/rules.minify.hash)，不附带浏览地址、配置或 Cookie。下载、SHA-256 校验、解析或网络规则安装失败时保留上次可用规则。

- 在设置页查看同步状态、已加载的域名和参数，或点击“立即更新”。关闭“每天自动更新”会保留已加载的规则。移除规则会同时暂停自动更新。
- 可选择本地 ClearURLs JSON 文件，预览转换结果后应用。手动导入会替换 ClearURLs 规则并暂停自动更新。原有自定义规则和白名单会保留。
- 仅转换支持的站点域名模板和字面查询参数名，参数名按大小写精确匹配。跳过全局匹配、带例外或重定向的站点、复杂表达式、广告拦截及原始 URL 重写，不执行下载的代码。ClearURLs 与内置预设独立生效，白名单优先于两者。

## 使用边界

- 域名覆盖子域名。若子域名继承了父域名白名单，请在设置页管理父域名。中文域名会转换为 Punycode。
- 路径特征区分大小写。`/search?` 匹配根路径下的搜索页，`/status/` 匹配路径片段，查询值里的同名片段不会触发规则。
- 复制和站内脚本净化保留其余参数的编码、顺序及片段。Chrome 网络层转换可能把 `&flag` 写为 `&flag=`。依赖完整签名或特殊参数的站点可加入白名单。

## 安装使用

1. 在 Chrome 地址栏打开 `chrome://extensions/`。
2. 开启右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择本项目目录 `pure-url` 即可。

更新已加载的扩展时，请在 `chrome://extensions/` 点击 PureURL 的重新加载按钮，并按提示授予新增权限。从 1.0 升级时，若遇到含无效域名的旧规则，扩展会将原配置备份到本地存储 `pureUrlLegacyBackup`，并跳过无效条目。

## 回归测试

在 Node.js 20+ 下运行 `node --test tests/*.test.js`。测试使用模拟的 Chrome API 和规则响应，不访问网络。

## 开源与 Edge 上架

本项目以 MIT 许可证开源。Edge Add-ons 提交所需的权限说明、隐私披露和打包步骤见 [EDGE_STORE_CHECKLIST.md](EDGE_STORE_CHECKLIST.md)。运行 `./scripts/package-edge.sh` 可生成上传 ZIP。
