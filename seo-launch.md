# Cycle Calculator 上线清单

## 1. 部署 `www` 正式版

唯一主站是 [https://www.cycle-calc.com/](https://www.cycle-calc.com/)。Cloudflare Workers Builds 的生产分支为 `main`，构建命令 `npm run build`，部署命令 `npx wrangler deploy`。在 **Settings → Build → Build variables and secrets** 检查以下变量。设置后重新构建，仅修改运行时变量不会改变静态 HTML。

- `SITE_URL`：不用设置，默认 `https://www.cycle-calc.com`。若已配置其他临时域名，删除该变量或改成正式地址。
- `SEO_NOINDEX`：正式构建留空。开发模式、Workers 非 `main` 分支或 `SEO_NOINDEX=1` 的构建使用 `noindex, follow`，不输出正式网址和 Google 验证信息。本地模拟预览可运行 `SEO_NOINDEX=1 npm run build`。`noindex` 不限制访问。
- `GOOGLE_SITE_VERIFICATION`：可选。填写 Search Console HTML 验证标签的 `content` 值，不要复制整个标签。用 DNS 验证时留空。
- `ADSENSE_CLIENT_ID`：可选。填写 `ca-pub-` 加 16 位发布商编号。未配置时，`ads.txt` 只有注释。

### 裸域 301（Cloudflare 域名设置）

在 Cloudflare 选择 **cycle-calc.com → Rules → Redirect Rules → Single Redirect**，创建一条通配符规则（[官方示例](https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-root-to-www/)）。两个主机均需经过 Cloudflare 代理，不能同时设置反向的 `www` 到裸域规则。

- Request URL：`http*://cycle-calc.com/*`
- Target URL：`https://www.cycle-calc.com/${2}`（第一个 `*` 匹配协议后缀，第二个匹配路径）
- Status code：`301`；勾选 **Preserve query string**，保存并部署。

验证 `https://cycle-calc.com/ja/?ref=test` 应一次跳转到 `https://www.cycle-calc.com/ja/?ref=test`。`www` 上的同一页面应返回 200，canonical 不含查询参数。开启 Always Use HTTPS 以覆盖 `http://www.cycle-calc.com/`。这条域名规则不在仓库中，静态资源的 `_redirects` 不支持按主机名匹配。

## 2. 检查线上响应

以下路径相对于 `https://www.cycle-calc.com`，均应返回 HTTP 200，且不要求登录：

- 首页及各语言页面：`lang`、标题、描述、关键词、应用及 FAQ 的 JSON-LD 和页面语言一致。每页的 canonical 指向自身的 `www` 地址；`hreflang` 包含全部语言（含自身）和指向英文首页的 `x-default`。确认页面及响应头没有 `noindex`。
- [robots.txt](https://www.cycle-calc.com/robots.txt)：包含 `Sitemap: https://www.cycle-calc.com/sitemap.xml`；[sitemap.xml](https://www.cycle-calc.com/sitemap.xml) 中每份语言词典只对应一个 `<loc>`，同一份地图覆盖全部语言。若使用 Cloudflare 的托管 robots 功能，检查它没有覆盖站点地图或阻止 Googlebot。
- `/share.png`：可直接打开的社交分享图，不包含用户日期。
- `/ads.txt`：配置发布商后，核对发布商号与 AdSense 后台一致。文件中的编号以 `pub-` 开头，网页验证标签中的编号以 `ca-pub-` 开头。

另外访问一个不存在的路径，应返回 HTTP 404。可用 [Schema Markup Validator](https://validator.schema.org/) 检查两个页面的结构化数据。标记通过验证不代表一定会显示富媒体结果。

## 3. 提交 Google Search Console

1. 在 [Search Console](https://search.google.com/search-console/) 添加「网址前缀」资源 `https://www.cycle-calc.com/`。也可选择「网域」资源 `cycle-calc.com`，通过 Cloudflare DNS 的 TXT 记录同时验证裸域和所有子域名。参见[所有权验证说明](https://support.google.com/webmasters/answer/9008080)。
2. 在「站点地图」提交 `https://www.cycle-calc.com/sitemap.xml`（若已有网址前缀只填 `sitemap.xml`），无需分别提交每个语言。用「网址检查 → 测试实际网址」检查首页和代表性语言路径，确认允许编入索引，再请求收录。
3. 在「效果」中分语言页面查看查询词、展示次数、点击率和排名。持续检查移动端 Core Web Vitals。同步更新中英文计算示例、适用范围和可信来源；未经专业审核不要标注「已医学审核」。Google 不使用 `meta keywords` 排名，收录和前十排名都无法保证。

## 4. 接入 AdSense 前

在 [AdSense](https://adsense.google.com/) 添加正式站点，设置 `ADSENSE_CLIENT_ID` 后重新构建、发布。可用账号元标签验证站点，按后台提示申请审核，并[检查 ads.txt](https://support.google.com/adsense/answer/7584263)。这些配置不会加载广告脚本或自动投放广告。

接入真实广告前，先完善中英文隐私政策和联系渠道，按投放地区落实同意管理要求（适用时采用 Google 认证的 CMP）。不得根据经期、排卵或怀孕风险等健康信息做个性化广告。不要把输入、结果或游标操作写进 URL、分析事件或广告参数。加入任何第三方脚本后，重新核对其数据访问范围和页面隐私说明。
