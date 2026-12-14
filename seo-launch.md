# Cycle Note 上线清单

## 1. 绑定域名并配置生产构建

在 Cloudflare 的 `cycle-note` Worker 上绑定自定义域名，等 HTTPS 可用后，选定一个主域名（带或不带 `www` 二选一）。将其他自有域名永久重定向到主域名，保留路径，避免把 `/zh-CN/` 重定向到英文首页。确认正式域名正常后，可关闭 `workers.dev` 入口。

按 [.env.example](./.env.example) 设置以下构建变量。它们会出现在公开文件中，不要填写 API 密钥、登录凭据或用户信息。

- `SITE_URL`：正式上线必填，包含 `https://` 和主域名，不含子路径、参数或片段。未填时，页面声明 `noindex, follow`，站点地图不含网址，且不输出 Google 验证信息。`robots.txt` 仍允许抓取，以便搜索引擎读到 `noindex`。这不等于访问控制。
- `GOOGLE_SITE_VERIFICATION`：可选。填写 Search Console HTML 验证标签的 `content` 值，不要复制整个标签。用 DNS 验证时留空。
- `ADSENSE_CLIENT_ID`：可选。填写 `ca-pub-` 加 16 位发布商编号。未配置时，`ads.txt` 只有注释。

选择一种发布方式：

- **Cloudflare Workers 连接 Git**：将根目录设为包含 `package.json` 和 `wrangler.jsonc` 的目录。使用 Node.js 22.14 或以上，构建命令 `npm run build`，部署命令 `npx wrangler deploy`。仅在正式构建中设置上述变量，保存后重新构建并部署。
- **本地构建后直接上传**：在 `cycle-note/` 下按模板创建 `.env.production.local`，执行 `npm ci`、`npm run build`，然后只上传 `out/` 到 Pages。要重新生成不收录的预览版本，请先移除本地生产变量或将 `SITE_URL` 置空后重新构建。

这是静态导出。修改环境变量、域名或验证编号后必须重新构建，不能只改运行时配置。不要把带正式配置的 `out/` 上传到公开预览站。

## 2. 检查线上响应

以下路径相对于 `SITE_URL`，均应返回 HTTP 200，且不要求登录：

- `/` 和 `/zh-CN/`：查看网页源代码，确认 `lang`、标题、描述、关键词、JSON-LD 和页面语言一致。每页的 canonical 指向自身；`hreflang` 同时包含 `en`、`zh-CN` 和指向英文首页的 `x-default`。确认页面及响应头没有 `noindex`。
- `/robots.txt`：包含正式域名下的 `Sitemap:` 地址；`/sitemap.xml` 包含两个正式页面及各自的语言链接。若使用 Cloudflare 的托管 robots 功能，检查它没有覆盖站点地图或阻止 Googlebot。
- `/share.png`：可直接打开的社交分享图，不包含用户日期。
- `/ads.txt`：配置发布商后，核对发布商号与 AdSense 后台一致。文件中的编号以 `pub-` 开头，网页验证标签中的编号以 `ca-pub-` 开头。

另外访问一个不存在的路径，应返回 HTTP 404。可用 [Schema Markup Validator](https://validator.schema.org/) 检查两个页面的结构化数据。标记通过验证不代表一定会显示富媒体结果。

## 3. 提交 Google Search Console

1. 在 [Search Console](https://search.google.com/search-console/) 添加「网域」资源，按提示在 Cloudflare DNS 添加 Google 提供的 TXT 记录，验证并保留记录。也可以用「网址前缀」资源，填写完整 HTTPS 地址，按上面的 HTML 标签方式重新构建、发布后验证。参见[所有权验证说明](https://support.google.com/webmasters/answer/9008080)。
2. 在「站点地图」提交正式域名下的 `/sitemap.xml`。用「网址检查」分别测试英文和中文页面，确认可编入索引，再请求收录。
3. 在「效果」中分语言页面查看查询词、展示次数、点击率和排名。持续检查移动端 Core Web Vitals。同步更新中英文计算示例、适用范围和可信来源；未经专业审核不要标注「已医学审核」。Google 不使用 `meta keywords` 排名，收录和前十排名都无法保证。

## 4. 接入 AdSense 前

在 [AdSense](https://adsense.google.com/) 添加正式站点，设置 `ADSENSE_CLIENT_ID` 后重新构建、发布。可用账号元标签验证站点，按后台提示申请审核，并[检查 ads.txt](https://support.google.com/adsense/answer/7584263)。这些配置不会加载广告脚本或自动投放广告。

接入真实广告前，先完善中英文隐私政策和联系渠道，按投放地区落实同意管理要求（适用时采用 Google 认证的 CMP）。不得根据经期、排卵或怀孕风险等健康信息做个性化广告。不要把输入、结果或游标操作写进 URL、分析事件或广告参数。加入任何第三方脚本后，重新核对其数据访问范围和页面隐私说明。
