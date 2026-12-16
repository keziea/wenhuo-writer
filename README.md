# 文火（Wenhuo Writer）

完全离线、零 AI、本地优先的 Windows 桌面手写小说工作台。每本书是一个独立书稿文件夹，正文永远是标准 Markdown 独立文件，sqlite 只存元数据与索引——软件坏了，用记事本照样能打开全部书稿。

## 特性

- **书架优先**：启动进入书架，默认暖调暗色低对比护眼主题「炉火」，同时提供「暖纸 / 玄墨 / 雾白」；卡片/列表双视图、虚拟滚动、状态筛选计数、搜索书名与标签、四种排序、自定义标签、归档区、右键菜单。
- **开新书零门槛**：书名、封面、模板、保存路径全部可跳过；书名/卷名/章名可永久留空，界面只显示「未命名书稿 / 第1卷 / 第1章」，永不催促。
- **状态只是标签**：连载 / 搁置 / 完结可任意切换，任何状态都不锁稿，完结后仍可继续改稿加章。
- **写作体验**：三栏可折叠（目录树 / 编辑器 / 辅助面板）；纸页顶部单行紧凑章节头（「第N章」+ 可留空的章节名 + 当前卷标签 + 内联格式条），正文紧贴其下直接开写，段落首行不缩进、与章节头左对齐；ProseMirror 轻预览与 Markdown 源码双视图；专注全屏；700ms 静默自动保存与关窗同步落盘；本章/本卷/全书三档字数。
- **卷与卷名**：每个卷行固定显示「第1卷」等序号，卷名可留空；卷行常显铅笔、双击或右键「设置卷名」随时改名，侧栏底部常显「新增一卷」，写几卷由作者自己决定；卷名同步显示在章节头并写入导出文件。
- **版本与安全**：自动/手动快照（每章上限 60 份）、预览与回滚（回滚前自动留档）；全书跨卷检索与正则替换（先预览、替换前快照）。
- **资料与交付**：设定卡片（人物/势力/地点/道具，自建字段）、灵感碎片池（可插入正文）、导出整书 / 按卷勾选 / 按章勾选为 Markdown、纯文本、EPUB 3 或单文件 HTML、手动 ZIP 备份、定时自动备份与保留清理、外部 txt/md 拖入自动成章。
- **完整数据迁移**：书架顶栏「数据迁移」可把全部书稿（正文、局部库、设定、灵感、快照、封面）与软件设置打包为单个 ZIP；新电脑/重装/刷机后可从 ZIP 或解压后的文件夹导入，书稿复制到当前书稿目录并重新登记，设置随包恢复，本机已有同编号书稿自动跳过不覆盖。
- **个性化**：炉火（默认暖调暗色，深夜台灯感）/ 暖纸（暖米黄纸感）/ 玄墨 / 雾白四主题；字体、字号、字重、行高、页边距、栏宽可调；15 条快捷键全量自定义；窗口与上次书稿记忆。
- **彻底离线**：无 AI、无联网、无遥测、无自动更新；主进程默认拦截一切外部请求。

## 快速开始（用户）

1. 运行安装包 `release\Wenhuo-Setup-1.3.0.exe` 安装（可自选安装目录），或直接运行免安装目录 `release\win-unpacked\文火.exe`。
2. 首次启动进入书架 → 点「开新书」→ 书名可留空 → 直接开始写作。
3. 书稿默认保存在 `文档\文火书稿\<书稿文件夹>\`，可在开新书时或设置里修改默认保存目录。
4. 换电脑/重装/刷机前：书架顶栏「数据迁移」→「导出完整数据（ZIP）」；在新环境同一入口选择「从 ZIP 数据包导入」或「从文件夹导入」即可恢复全部书稿与设置。

详细操作见 `docs/L3_使用/30_用户操作手册.md` 与 `docs/L3_使用/31_快捷键与备份恢复.md`。

## 开发与构建

环境：Windows 10/11 x64、Node.js ≥ 20（已验证 v22.23.2）、npm ≥ 10（已验证 10.9.8）。不需要 Rust。

```powershell
Set-Location -LiteralPath 'E:\VibeCoding\Write'
npm install
npm run dev                 # 开发模式：Vite (127.0.0.1:5173) + Electron
npm test                    # 存储层测试（tests\storage.test.cjs，7 项）
npx vite build              # 仅构建渲染层到 dist/
node tests\e2e.cjs          # Electron 端到端冒烟（21 阶段，隔离 .e2e/）
npm run build               # 免安装目录版 → release\win-unpacked\文火.exe
node tests\smoke-packaged.cjs   # 打包产物冒烟（4 步，隔离 .e2e-packaged/）
npm run icon                # 由 build\icon.svg 生成 build\icon.png 与 build\icon.ico
npm run dist                # NSIS 安装包 → release\Wenhuo-Setup-1.3.0.exe
```

国内网络首次打包建议设置镜像：

```powershell
$env:ELECTRON_BUILDER_BINARIES_MIRROR = 'https://npmmirror.com/mirrors/electron-builder-binaries/'
$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
```

更多细节（迁移操作步骤、故障排查、编码约定）见 `docs/L2_实现/23_开发与构建手册.md`。

## 技术栈

| 层 | 选型 |
|---|---|
| 桌面壳 | Electron 37（`contextIsolation` + `sandbox` + 离线拦截） |
| 渲染层 | Vue 3 + Pinia + TypeScript + Vite 7 |
| 编辑器 | ProseMirror + prosemirror-markdown（轻预览），textarea（源码视图） |
| 数据 | sql.js（SQLite WASM）、标准 Markdown 文件、JSON、adm-zip |
| 测试 | node:test（存储层）、playwright-core（Electron 端到端与打包产物冒烟） |
| 打包 | electron-builder（win x64，NSIS + 目录版） |

> 选型说明：原规格倾向 Tauri + Rust + WebView2，但交付环境无 Rust 工具链，故采用 Electron 并在 `docs/L0_宪法/adr/ADR-0002-桌面技术栈选型Tauri与Electron.md` 如实记录对比、影响与回滚路径。

## 文档体系（唯一事实源）

| 入口 | 用途 |
|---|---|
| `AGENTS.md` | AI/新开发者接手须知与必读顺序、硬性禁令、同步流程 |
| `PROGRESS.md` | 当前版本、编号完成情况、验证记录、下一步 |
| `CHANGELOG.md` | 版本变更日志 |
| `KNOWN_ISSUES.md` | 已知问题、文档冲突记录与待办优先级 |
| `docs/INDEX.md` | 全部文档的一句话摘要、状态与行数 |
| `docs/L0_宪法/` | 项目宪法、术语表、ADR-0001 → ADR-0006 |
| `docs/L1_规格/` | 需求规格说明书（REQ-001→062）、功能清单（FEAT-001→049）、版本路线图 |
| `docs/L2_实现/` | 技术架构、数据结构与文件规范（完整 DDL 与迁移）、视觉与交互规范、开发与构建手册 |
| `docs/L3_使用/` | 用户操作手册、快捷键与备份恢复 |

## 数据与备份

| 数据 | 位置 |
|---|---|
| 书稿正文 | `<书稿文件夹>\01_正文\第NN卷\第NNNN章.md` |
| 书稿索引（不含正文） | `<书稿文件夹>\.meta\book.sqlite` |
| 设定 / 灵感 | `<书稿文件夹>\02_设定资料\*.json`、`03_灵感碎片池\*.json` |
| 快照 / 自动备份 | `<书稿文件夹>\04_导出备份\版本快照\`、`04_导出备份\自动备份\` |
| 全局设置与书稿列表 | `%APPDATA%\wenhuo-writer\library.sqlite`、`window-state.json`、`database-backups\` |

整目录复制 `<书稿文件夹>` 到另一台电脑后在书架点「导入书稿」即可继续写；需要连同全部书稿与软件设置一起迁移时，使用书架顶栏「数据迁移」导出/导入完整数据 ZIP（导入也支持解压后的文件夹）。完整数据包不重复打包旧 `.zip` 与「自动备份」目录，导入 ZIP 前会校验条目路径阻止路径穿越。

## 打包产物（2026-12-16 实测）

| 产物 | 路径 | 大小 |
|---|---|---|
| 免安装目录版 | `release\win-unpacked\文火.exe` | 目录约 368.7MB（含 Chromium） |
| NSIS 安装包 | `release\Wenhuo-Setup-1.3.0.exe` | 约 109.8MB（115,174,637B） |

已配置自定义应用图标 `build/icon.ico`；安装包未做代码签名（见 `KNOWN_ISSUES.md` KI-010）。

## 仓库（Gitee）

- 仓库地址：https://gitee.com/azs_A/wenhuo-writer
- 源码已提交至 `master` 分支（V1.3.0，提交 `a96b629` 起）；`node_modules/`、`dist/`、`release/`、`.e2e/`、`.e2e-packaged/` 等生成物由 `.gitignore` 排除，不随仓库提交。
- 该仓库创建时默认可见性为私有；仓库主账号登录 Gitee 后可在仓库「管理 → 仓库设置」中改为公开。

## 许可

MIT（见 `package.json`）。