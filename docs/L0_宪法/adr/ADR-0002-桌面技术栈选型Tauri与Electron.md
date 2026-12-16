# ADR-0002 桌面技术栈选型：Tauri 与 Electron

| 字段 | 内容 |
|---|---|
| 文档ID | ADR-0002 |
| 文档版本 | 1.1 |
| 对应软件版本 | 文火 V1.1.0 |
| 最后更新日期 | 2026-12-16 |
| 关联需求/功能编号 | REQ-050、REQ-054、REQ-056；FEAT-040、FEAT-041、FEAT-043、FEAT-044 |

## 1. 背景

文火需要 Windows 桌面壳承载 Vue 3 + ProseMirror 编辑器，并在本地读写 Markdown、sqlite 与 ZIP。原规格倾向 Tauri（Rust 后端 + Windows WebView2）并计划以 Rust 作为主进程语言。实际交付环境为 Windows 开发机，工具链探测结果：Node v22.23.2、npm 10.9.8、Python 可用；**无 cargo / rustc / rustup**，当前网络与时间预算内无法安装并编译 Rust 工具链；要求的核心目标是一次性交付可运行、可构建、可验证的完整软件。因此必须在 Tauri 与 Electron 之间重新对比并给出诚实结论。

## 2. 备选方案对比

| 维度 | Tauri + Vue3（原计划） | Electron + Vue3（实际采用） |
|---|---|---|
| 主进程语言 | Rust | Node.js（CommonJS 服务模块） |
| 渲染内核 | Windows WebView2（系统自带） | 随应用分发的 Chromium（Electron 37） |
| 安装体积 | 小（约 10MB 级） | 较大（约 100MB 级，打包后安装包约 80–110MB） |
| 高刷与渲染一致性 | 依赖 WebView2 版本与系统策略，不同机器差异大 | Chromium 版本固定，渲染与高刷帧节奏确定，可关闭 `backgroundThrottling` |
| 本地 SQLite | rusqlite / 原生绑定，需 Rust 编译 | sql.js（WASM），零原生模块编译，两壳均可用 |
| 离线拦截 | 需在 Rust 侧配置 allowlist | `session.webRequest.onBeforeRequest` 显式默认拒绝，仅放行本地文件/开发本机 |
| 构建环境要求 | 需 Rust 工具链 + MSVC 构建工具 | 仅需 Node + npm；打包用 electron-builder |
| 内存占用 | 较低 | 较高（Chromium 内核） |
| 安全模型 | capability 权限白名单较细 | `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`、preload 白名单 IPC |
| 迁移成本 | 若将来切回，前端与业务服务可复用，需重写桌面壳 IPC 绑定 | 当前 IPC 层全部收口在 `electron/main.cjs` 与 `src/api.ts` |

## 3. 最终选择

**采用 Electron + Vue 3 + Vite + TypeScript + ProseMirror + sql.js，作为 V1.1.0 的交付实现**，并保持初版架构承诺：

1. 前端不直接接触 Node.js：`preload.cjs` 仅暴露 `window.wenhuo.invoke(channel, payload)` 与 `saveChapterSync`，`contextIsolation`、`sandbox` 开启，`nodeIntegration` 关闭。
2. 业务能力全部封装在 `electron/services/{db,text,bookStore,library}.cjs`，与 Electron 壳解耦；若未来要迁移 Tauri，只需以 Rust 重写 IPC 适配层与文件/数据库服务，渲染层（`src/`）与 REQ/FEAT 契约可保留。
3. 原 Tauri 路线的核心收益（小体积、原生 SQLite）记入 `KNOWN_ISSUES.md` 作为已知折衷，不虚报为已实现。
4. 高刷帧节奏改由 Electron Chromium 保证：窗口 `backgroundThrottling: false`，编辑器增量事务、长列表虚拟滚动、动效只走 `transform/opacity`，不使用持续动画循环或轮询渲染。

## 4. 影响面

| 影响对象 | 影响 |
|---|---|
| `electron/main.cjs`、`electron/preload.cjs`、`src/api.ts` | Electron 窗口、离线拦截、原生对话框与 IPC 路由 |
| `electron/services/*.cjs` | 以 Node 实现 sqlite(WASM)、Markdown、目录、ZIP |
| `package.json`、`tests/e2e.cjs` | electron-builder 打包 NSIS/免安装目录；playwright-core 驱动 Electron 冒烟 |
| 文档 20/21/23 | 技术架构、开发手册、打包说明均按 Electron 实际命令书写 |
| 体积与分发 | 安装包包含 Chromium，体积显著大于 Tauri 方案 |

## 5. 回滚方式

1. 保留 `src/` 渲染层与 `src/api.ts` 的 IPC 契约不变，新增 Tauri Rust 适配层逐通道实现 `electron/main.cjs` 中的 handle 名称。
2. 数据格式（`.md` + `book.sqlite` + 目录树）不依赖 Electron，可由 Rust 直接读写同一书稿文件夹，用户无需迁移书稿。
3. 若 Electron 方案出现阻断性缺陷，可回滚到同一提交的 Electron 版本；回退到 Tauri 需在新 ADR 记录并完成 IPC 对照测试。

## 6. 已实现 / 未实现

| 已实现 | 未实现 |
|---|---|
| Electron 37 + Vue 3 + Vite 7 + TypeScript + ProseMirror + sql.js 完整应用；沙箱化 preload IPC；离线请求拦截；electron-builder 打包配置；Electron 端到端冒烟测试。 | 原计划的 Rust + Tauri 实现、WebView2 专项适配与 Rust 单元测试；安装包瘦身与代码签名（未配置证书）。 |