# Cycle Note · 月经周期刻度尺

Next.js 静态站，默认英文 `/`，简体中文 `/zh-CN/`。浏览器语言不会强制跳转。导航下拉框和页脚都能切换语言，切换后不传递任何健康数据。

**首次部署不需要域名。** 先用 Cloudflare Workers 提供的 `workers.dev` 地址验收。`SITE_URL` 留空时可以正常访问，页面声明 `noindex`，站点地图不列出网址。`noindex` 不能限制访问，公开地址仍可访问。

## 本地运行

在 `cycle-note/` 目录下执行。已验证环境：Node.js 22.14.0、npm 10.9.2、Next.js 16.5.1。

```sh
npm ci
npm run dev
```

开发地址默认为 `http://localhost:3000`。要查看静态导出结果，执行 `npm run build`，再执行 `npm run preview -- --port 8788`，打开 `http://127.0.0.1:8788`。

## 复现验收

```sh
npx playwright install chromium webkit
npm run lint
npm run typecheck
npm test
npm run build
npx wrangler deploy --dry-run
npm run test:e2e
```

浏览器测试使用独立端口 8791 并自动启停 Wrangler。使用 `CAPTURE=1 npm run test:e2e` 可额外生成 `test-results/` 下桌面和移动端中英文截图（虚构示例日期）。仅部署 `out/`。

## 首次发布：GitHub → Cloudflare Workers 静态资源

1. 在 GitHub 创建空仓库，不要初始化 README。用 GitHub Desktop 将 `cycle-note/` 作为独立仓库发布，或在该目录执行以下命令。不要把整个 `Study/` 作为仓库。若已有仓库，请沿用原分支和远端，跳过初始化。

   ```sh
   git init -b main
   git add .
   git status --short
   ```

   核对暂存列表：应包含源码、`locales/`、`package-lock.json` 和 `.env.example`，不应包含真实环境变量、`node_modules/`、`out/`、`.next/` 或 `.wrangler/`。核对后替换下方远端地址再执行：

   ```sh
   git commit -m "Initial Cycle Note static site"
   git remote add origin https://github.com/OWNER/REPO.git
   git push -u origin main
   ```

2. 在 **Workers & Pages** 打开 `cycle-note` Worker，确认已连接 GitHub 仓库，生产分支为 `main`。构建根目录使用包含 `package.json` 和 `wrangler.jsonc` 的目录（独立仓库即仓库根目录）。使用 Node.js 22.14 或更高版本，构建命令 `npm run build`，部署命令 `npx wrangler deploy`。
3. 第一次部署时，生产和预览环境均留空 `SITE_URL`、`GOOGLE_SITE_VERIFICATION`、`ADSENSE_CLIENT_ID`。在生成的 `workers.dev` 地址上直接打开 `/`、`/zh-CN/`，刷新中文页、切换语言并拖动日期，检查 `/en/` 和不存在的路径返回 404。
4. 验收后再绑定自定义域名，按[正式域名上线清单](./seo-launch.md)设置生产变量并重新部署。此时再验证 Search Console 和提交站点地图。

`wrangler.jsonc` 必须随代码提交。Wrangler 只发布 `out/`；预检日志应显示 `Read … files from the assets directory …/out`。如果出现 `OpenNext` 或 `.next/standalone`，请检查构建的提交和根目录是否包含该配置文件。不要重新部署缺少配置的旧提交。

## 添加语言

1. 复制 `locales/en.json` 到 `locales/<语言代码>.json`。文件名区分大小写，使用规范语言标签，例如 `ja.json` 或 `pt-BR.json`。
2. 以日语为例，填写 `"locale": "ja"`、`"languageName": "日本語"`、`"ogLocale": "ja_JP"`，翻译其他字段，包括 SEO、无障碍标签和常见问题。不要将未完成的 JSON 放在 `locales/` 下。
3. 重启开发服务器或重新构建。`src/i18n/config.ts` 扫描文件名，`src/i18n/dictionary.ts` 按英文词典结构检查字段。缺失字段、空译文或不匹配的语言代码会导致构建失败。日期、数字和天数单位由浏览器 `Intl` 按语言格式化。
4. 运行 `npm test`、`npm run build` 和 `npm run test:e2e`。检查 `out/ja/index.html`、语言菜单、移动端排版和跨月日期。新语言自动加入已有的搜索元数据，配置正式域名后才会写入站点地图。

路由不随语言数量增加：`src/app/(default)/` 提供英文首页，`src/app/[locale]/` 通过 `generateStaticParams` 导出所有其他语言。每页仅向浏览器提供当前语言的内容和语言选项，不需要在线翻译接口。

## 当前计算规则

选择的经期首日往前推 14 天为预计排卵日。红色覆盖该日前 5 天、当天和后 4 天；这是展示规则，不是实测的易孕期。实际排卵时间可能变化，不可据此避孕。经期天数可调 1–10 天，默认 7 天。28 天是默认显示窗口，并非输入者的真实周期长度。

例如，12 月 15 日对应预计排卵日 12 月 1 日，红色区间为 11 月 26 日至 12 月 5 日，粉色为 12 月 15–21 日。点按尺面日期即可设为经期首日，也可拖动粉色游标或点击两侧箭头调整。左右拖动尺面只浏览，不改变首日。

修改算法时，请同步更新 [locales](./locales/) 中各语言的文案、计算示例和测试。

## 交接入口

- [早期技术设计](./technical-design.md) 和 [早期实施计划](./implementation-plan.md) 保留历史方案；计算规则和部署命令以本页、自动化测试及上线清单为准。

技术路线：Next.js App Router + TypeScript，浏览器计算，通过 Cloudflare Workers Static Assets 托管静态导出。首版不需要账号、数据库或服务端 API。

如果更改周期长度或展示窗口，先同步修改示例、跨月推导与验收结果。
