# AGENTS.md — AI 接手须知

> 本文件是任何 AI（或新开发者）接手文火项目时的**唯一入口**。开始任何修改前，必须按 §1 的顺序读完文档，再动代码。

## 1. 必读顺序（不得跳读）

| 顺序 | 文档 | 读它为了 |
|---:|---|---|
| 1 | `docs/INDEX.md` | 确认文档清单、行数、状态与唯一事实源位置 |
| 2 | `PROGRESS.md` | 确认当前版本、已完成编号、下一步编号、阻塞项 |
| 3 | `docs/L0_宪法/00_项目宪法.md`（再读 `01_术语表.md` 与 `docs/L0_宪法/adr/`） | 红线：正文独立 Markdown、离线零 AI、状态不锁稿、留白不催促、性能红线、术语唯一 |
| 4 | `docs/L1_规格/10_需求规格说明书.md`（并按需读 `11_功能清单.md`、`12_版本路线图.md`） | 每条 REQ 的七字段定义与可测验收标准 |
| 5 | `docs/L2_实现/20_技术架构.md`（并按需读 `21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md`） | 模块落点、IPC 契约、保存链路、性能方案、DDL 与构建命令 |

## 2. 硬性禁令

| 禁令 | 说明 |
|---|---|
| 禁止擅自修改 L0 宪法层 | `docs/L0_宪法/**`（项目宪法、术语表、ADR）的修改必须新增 ADR 并写明背景/备选方案/最终选择/影响面/回滚方式；涉及宪法硬规则的修改需作者确认 |
| 禁止擅自修改 `docs/L2_实现/21_数据结构与文件规范.md` | DDL、目录名（`01_正文` 等）、书稿目录模板、文件命名规则、`schema_version` 属兼容性契约；修改必须新增 ADR、升级版本号、写迁移并补旧库升级测试 |
| 禁止正文入库 | `chapters`、`snapshots` 及任何 sqlite 表不得出现正文字段；正文与快照正文永远是独立 `.md` 文件 |
| 禁止新增 AI 或联网能力 | 不引入 AI SDK、模型配置、HTTP 客户端、遥测、自动更新、外链字体/CSS；主进程离线拦截不得放宽（开发模式仅放行 `127.0.0.1:5173`） |
| 禁止给书稿状态加只读锁 | 不得按 `book_info.status` 禁用编辑、保存、加章、移动、删除；归档是独立 `archived` 字段且可恢复 |
| 禁止强制标题 | 书名/卷名/章名允许永久留空，界面只显示「未命名书稿 / 第N卷 / 第N章」，不得弹窗催促 |
| 禁止虚报与省略 | 未实现的功能不得写进【已实现】；文档禁止「以下省略」「其余同理」「TODO」；功能状态只取 未开始/进行中/已完成/已废弃 |
| 禁止使用同义替换术语 | 只用 `01_术语表.md` 的叫法（书稿、卷、章、开新书、快照、回收站等），不得把书稿称为项目/作品/文档 |
| 禁止绕过文档 | 凡未写进文档的设计视为不存在；行为变更必须同步文档 |

## 3. 每次改动的必做同步

1. 修改代码前：在 `10_需求规格说明书.md` 找到对应 REQ，在 `11_功能清单.md` 找到对应 FEAT；新需求须先新增编号与验收标准，新功能须在 `11` 与 `12` 登记后方可写代码。
2. 源码文件顶部必须保留/更新「服务需求：REQ-xxx；对应功能：FEAT-xxx」注释（后端 `.cjs`、前端 `.ts/.vue`、测试文件都要）。
3. 改动完成后同步更新：
   - `CHANGELOG.md`（新增一条变更记录）；
   - `PROGRESS.md`（当前版本、已完成编号、下一步编号、阻塞项、本轮改动摘要）；
   - 受影响文档的【已实现 / 未实现】两栏；
   - 若涉及数据结构/交互/构建命令：`21` / `22` / `23`；
   - `docs/INDEX.md` 中对应文档的状态与行数。
4. 两份文档冲突时：**以 L0 宪法层为准**，立即把冲突登记进 `KNOWN_ISSUES.md` 并修正非宪法层文档，不得默默保留冲突。
5. 回归门禁：
   - `npx vite build` 成功；
   - `node --test tests\storage.test.cjs` 全部通过；
   - `node tests\e2e.cjs` 输出 `ALL PASSED` 且页面错误为 0；
   - `npm run check:repo` 输出 `PASS`（公开仓库只含软件源码与演示素材，不含用户书稿、数据库、设置、备份或安装包）；
   - 打包相关改动须跑 `npm run build` / `npm run dist` 并在 `PROGRESS.md` 记录产物路径。
6. 提交前自检：红线检查表（`00_项目宪法.md` §7）、术语一致性、单份文档 ≤300 行（超出必须拆分并更新 `docs/INDEX.md`）、`npm run check:repo`；每次版本更新与 Bug 修复须同步写入 `README.md`「更新与修复记录」。

## 4. 当前项目状态（2026-12-16）

| 项 | 值 |
|---|---|
| 当前版本 | **文火 V1.4.5**（`package.json` version `1.4.5`） |
| 已交付范围 | REQ-001 → REQ-063（63 条）；FEAT-001 → FEAT-050（50 条，全部「已完成」）；V1.2.0 完成写作页紧凑章节头、卷名设置与自由增删卷、MD/TXT/EPUB/HTML 四格式与整书/按卷/按章导出；V1.2.1 修正正文首行与章节头左对齐；V1.3.0 完成完整数据 ZIP 导出与 ZIP/文件夹导入（设置恢复、同编号跳过、路径安全校验）、打包体积优化与 Gitee 公开发布；V1.3.1 修复安装向导自动创建 `wenhuo-writer` 子文件夹；V1.3.2 优化目录树卷 / 章层级缩进 13px 并配导轨；V1.4.0 完成全面细节打磨：写作页 Ctrl+N 开新书、每书上次章节记忆（本机 localStorage，不改数据结构）、默认目录恢复按钮、输入法组合态保护、多层弹窗 Esc 只关最上层、单条底部提示、引用切换、导出弹窗加宽与多处交互修复；V1.4.1 修复专注模式正文内 Esc 被 ProseMirror 拦截、专注模式开新书后原生全屏未退出、弹窗/菜单 Esc 层级与开新书创建态 Esc 保护；V1.4.2 升级炉火/暖纸/玄墨/雾白主题层次与暖光、书架书卡悬停、写作页渐变章节头与侧栏、毛玻璃状态栏/提示条、统一轻抬缓动与页面淡入；V1.4.3 曾修复安装向导自选安装位置的路径清空回归；V1.4.4 将默认目录页替换为自定义 nsDialogs 目录页，点「浏览...」选好父目录后路径输入框立即显示自动追加 `wenhuo-writer` 后的完整路径；V1.4.5 修复目录页「浏览...」按钮过窄只显示「览」的问题并重排页面（浏览按钮与输入框自适应对齐、说明与示例间距优化），同时补强 `/` 斜杠路径、盘符根即时补全、浏览起点回退父目录与空输入回退逻辑；最终图形向导实测「浏览...」完整显示、选定父目录后框内即时显示 `...\wenhuo-writer`、临时父目录完整落盘 `...\Apps\wenhuo-writer` 且静默卸载清理干净 |
| 技术栈 | Electron 37 + Vue 3 + Vite 7 + TypeScript + Pinia + ProseMirror + sql.js + adm-zip |
| 下一步待做功能编号 | **无未完成功能编号**（FEAT-001 → FEAT-050 全部已完成）。若新增功能，先新增 ADR（如涉及红线），再从 **FEAT-051** 起登记到 `11_功能清单.md` 与 `12_版本路线图.md`，并从 **REQ-064** 起在 `10_需求规格说明书.md` 登记需求 |
| 待办事项 | 见 `KNOWN_ISSUES.md` 的 KI-001 → KI-014（非阻断项：高刷物理屏实测报告、打包 exe 完整端到端、代码签名等；KI-013 已于 V1.4.1 关闭，KI-014 已于 V1.4.3 关闭、V1.4.4 完成目录页即时显示修复、V1.4.5 完成「浏览...」按钮显示与目录页优化，KI-012 状态更新至 V1.4.5 发行版） |
| 已知阻塞项 | 无 |

## 5. 关键命令速查

```powershell
Set-Location -LiteralPath '<项目目录>'
npm test                       # 存储层测试 tests\storage.test.cjs（7 项）
npx vite build                 # 构建渲染层到 dist/
node tests\e2e.cjs             # Electron 端到端冒烟（21 阶段，隔离 .e2e/）
npm run dev                    # 开发模式（Vite + Electron）
npm run icon                   # 由 build\icon.svg 生成 build\icon.png 与 build\icon.ico
npm run build                  # 免安装目录版 → release\win-unpacked\文火.exe
node tests\smoke-packaged.cjs  # 打包产物冒烟（4 步）
npm run dist                   # NSIS 安装包 → release\Wenhuo-Setup-1.4.5.exe（build\installer.nsh 自定义目录页：完整「浏览...」按钮、即时显示并追加 wenhuo-writer 子目录）
npm run check:repo             # 发布前仓库清洁审计（当前文件与 Git 历史）
```

打包镜像：

```powershell
$env:ELECTRON_BUILDER_BINARIES_MIRROR = 'https://npmmirror.com/mirrors/electron-builder-binaries/'
$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
```

## 6. 快速定位表

| 想改什么 | 去哪个文件 | 必读文档 |
|---|---|---|
| 书架、筛选、排序、归档、右键 | `src/components/ShelfView.vue`、`BookCard.vue`、`BookRow.vue`、`VirtualBookGrid.vue`、`BookMetaModal.vue` | 10 §2、22 §7 |
| 开新书与目录模板 | `src/components/NewBookModal.vue`、`electron/services/bookStore.cjs`、`library.cjs` | 21、ADR-0006 |
| 目录树、拖拽、回收站 | `src/components/SidebarTree.vue`、`MoveChapterModal.vue`、`MoveVolumeModal.vue` | 10 §4、22 §7 |
| 编辑器、章节头、Markdown 往返、字数 | `src/components/EditorPane.vue`、`src/utils/wordCount.ts`、`electron/services/text.cjs` | ADR-0003、20 §4–5、22 §7 |
| 自动保存、关窗保存 | `src/stores/app.ts`、`electron/main.cjs`、`bookStore.cjs` | 20 §4 |
| 快照、检索替换 | `SnapshotModal.vue`、`ReplaceModal.vue`、`bookStore.cjs`、`library.cjs` | 10 §5、31 |
| 辅助面板（设定/灵感）、导出、备份、数据迁移 | `AuxPanel.vue`、`ExportModal.vue`、`DataTransferModal.vue`、`text.cjs`、`library.cjs`（`buildExport`：整书/按卷/按章 × MD/TXT/HTML/EPUB 3；`exportAllData`/`importAllData`：完整数据 ZIP/文件夹） | 10 §9（REQ-061/062）、20 §4.1、22 §7、31 |
| 主题、排版、快捷键 | `src/style.css`（四主题令牌）、`src/App.vue`、`src/utils/shortcuts.ts`、`SettingsModal.vue` | 22、31 §1 |
| 品牌标识与图标 | `src/components/BrandMark.vue`、`build/icon.svg`、`scripts/build-icon.cjs` | 22、23 §5 |
| 发布、打包瘦身与仓库清洁 | `README.md`、`docs/assets/readme/`、`scripts/after-pack.cjs`、`scripts/check-repo-clean.cjs`、`build/installer.nsh`、`package.json`（`build` 与 `check:repo`） | 23 §5、`KNOWN_ISSUES.md` KI-012 |
| 数据库 DDL 与迁移 | `electron/services/db.cjs` | 21（修改须走 ADR 流程） |
| 离线拦截与安全 | `electron/main.cjs`、`electron/preload.cjs` | 20 §7、ADR-0002 |

## 7. 已知环境事实

- 开发机为 Windows，PowerShell；无 cargo/rustc；Node v22.23.2、npm 10.9.8；Git 优先使用系统 `git`，没有时可设置环境变量 `GIT_EXE` 指向便携 MinGit。
- 项目源码仓库：`https://gitee.com/azs_A/wenhuo-writer`（公开，`master` 分支）；仓库只允许出现软件源码、文档与虚构演示素材，不得提交任何用户书稿/数据库/设置/备份/安装包。
- `.e2e/` 为测试隔离产物（运行 `node tests\e2e.cjs` 会重建），不属于交付数据；用户真实数据在 `%APPDATA%\wenhuo-writer` 与 `文档\文火书稿`。
- 主题键：`ember`（默认炉火）、`parchment`（暖纸，旧键 `paper` 自动迁移）、`ink`（玄墨）、`mist`（雾白）。
- 文档元信息：`docs/INDEX.md` 提供全部文档的一句话摘要、状态与行数。