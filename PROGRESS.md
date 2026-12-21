# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-21 |
| 当前版本 | 文火 V1.11.0（`package.json`：`1.11.0`） |
| 当前阶段 | V1.11.0 书稿重名自动编号与外部删除容错（FEAT-057 / REQ-070 / ADR-0013）：同目录同名书稿文件夹自动追加 `002`、`003`、`004`… 持续递增（开新书、AI 模板导入、完整数据导入导出统一）；软件运行期间外部删除/移走书稿文件夹后，右键删除改为「移除失效书稿记录」并自愈清理失效登记、关闭缓存、清空上次书稿，原目录同名重建复用原名；不改 schema、文件格式与快捷键；代码、回归、文档、双形态打包与 Gitee 发行版同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-070 | 70 | 70 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-070 为 V1.11.0 重名自动编号与外部删除容错，REQ-013 扩写验收标准；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-057 | 57 | 57 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条、V1.6 1 条、V1.7 1 条、V1.8 1 条、V1.9 1 条、V1.10 1 条、V1.11 1 条；FEAT-057 为 V1.11.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-058 起、新增需求从 REQ-071 起登记（须先立 ADR） |

## 2. 版本进度

| 版本 | 功能范围 | 状态 | 验证 |
|---|---|---|---|
| V0.1 – V1.4.x | 书架、开新书、目录树、编辑器、自动保存、字数、状态不锁稿、筛选、右键、归档、回收站、窗口记忆、快照、检索替换、辅助面板（设定/灵感）、多格式导出、自动/手动 ZIP 备份、拖入导入、四主题、排版、快捷键、离线、迁移、紧凑章节头、卷名与新增一卷、完整数据 ZIP 导出/ZIP 与文件夹导入、全局 Ctrl+N、每书上次章节、输入法组合态保护、弹窗 Esc 栈、单条底部提示、引用取消、自定义安装目录页「浏览...」修复 | 已完成，已并入后续版本 | 构建 + 存储测试 + 端到端 + 打包冒烟 + Gitee 发行版附件验证 |
| V1.5.0 | FEAT-051：章纲（`05_章纲/` 独立 Markdown、局部库 v2 `chapter_outlines`、三视图与提示词胶囊、侧栏标记、大纲合并导出 MD/TXT/HTML/EPUB、迁移携带） | 已完成 | 存储 9/9 + 端到端 + 打包冒烟 4 步 + 仓库审计 + Gitee |
| V1.6.0 | FEAT-052：设定类型 `_types.json`、大弹窗逐项/固定模板批量建卡、16 境界模板、字段同名自动关联、地点上级多级包含、详情跳转、紧凑与放大关系图谱、备份与迁移携带 | 已完成 | 存储 10/10 + 端到端 + 打包冒烟 4 步 + 仓库审计 + Gitee |
| V1.7.0 | FEAT-053：卷纲独立 `05_章纲/第NN卷/_卷纲.md`、局部库 v3 `volume_outlines` 与 v1/v2 自动备份迁移、四视图与侧栏入口、卷名编辑、复制/回收站/迁移联动、卷纲/章纲合并导出 | 已完成 | 存储 12/12 + 端到端 + 打包冒烟 4 步 + 仓库审计 + Gitee |
| V1.8.0 | FEAT-054：Ctrl+K 命令面板、Aa 排版速调浮层、F1 快捷键与小贴士、章纲/卷纲模板复制粘贴、空状态新建第一章、剪贴板纯文本 IPC、默认快捷键 17 条 | 已完成 | 存储 12/12 + 端到端 + 打包冒烟 5 步 + 仓库审计 + Gitee |
| V1.9.0 | FEAT-055：输入减负与差量字数、ProseMirror 80ms 节流与全路径冲刷、`pendingWordCount` 复用、Vite `manualChunks` 分包、今日写作进度与 `dailyGoal`、章纲视图两处修复 | 已完成 | 存储 12/12 + 端到端含 17g + 打包冒烟 5 步 + 仓库审计 + Gitee |
| V1.10.0 | FEAT-056：AI 书稿模板包（9 文件模板 ZIP 导出、提示词复制、ZIP/文件夹/单文件文本包导入、正文/卷纲/章纲/类型/卡片/灵感落盘、失败完整回滚、三步式宽弹窗）；CONST-002 修订为完全离线零内置 AI；`Wenhuo-Setup-1.10.0.exe` 与 `Wenhuo-1.10.0-Portable.7z` | 已完成 | 构建 + 存储 13/13 + 端到端全部阶段含步骤 22 + 打包冒烟 5 步 + 仓库审计 + Gitee 双附件 |
| V1.11.0 | FEAT-057：书稿重名自动编号（`原名/002/003/004…`，空书名 `未命名书稿002/003…`，AI 模板导入与完整数据迁移统一）+ 外部删除容错（`pruneStaleRegistry` 失效登记自愈、删除失效书稿弹「移除失效书稿记录」、原目录同名重建复用原名、打开失败自动刷新书架）；`Wenhuo-Setup-1.11.0.exe` 与 `Wenhuo-1.11.0-Portable.7z` | 已完成 | 构建 + 存储 14/14 + 端到端全部阶段含步骤 23–25 + 打包冒烟 5 步 + 仓库审计 + Gitee 双附件 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.11.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（24 份 docs 与行数已重算） |
| L0 | `00_项目宪法.md`（1.3）、`01_术语表.md`（1.8）、`ADR-0001` → `ADR-0013` | 已完成（版本与日期同步 V1.11.0；新增 ADR-0013 与 REQ-070 关联） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（新增 REQ-070 / FEAT-057，REQ-013 扩写外部删除验收，优先级统计 35/31/4） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（`21` 升 1.9 修正重名规则为 `原名`→`002/003…` 并补失效登记语义；`22` 增失效记录提示；`23` 更新测试 14 项、端到端 22–25、V1.11.0 产物与 Gitee 配额清理规则） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（删除整本书补失效处理、开新书补重名编号、常见问题新增两条） |

## 4. 验证记录（本轮 V1.11.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，156 modules transformed；分包输出 `index 247.03 kB (gzip 78.34 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 130.19 kB，无 >500 kB 告警 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 14/14 通过（新增第 14 项：同名书稿 `原名/002/003/004` 与空书名编号、AI 模板导入接续 `重名测试005`、外部删除后失效登记清理/缓存关闭/`lastOpenedBookId` 清空/同目录同名复用原路径且仅 1 条登记、仅删 `book.sqlite` 判失效） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 全部阶段 `ALL PASSED`，页面错误 0（版本断言 1.11.0；新增步骤 23 重名自动编号 `重名自动编号验证`/`002`/`003` 且无 ` (2)`；步骤 24 外部删除后删除弹出「移除失效书稿记录」、提示「书稿文件夹已不存在，已从书架移除记录」且卡片消失；步骤 25 原目录同名重建复用原名且无重复登记） | `.e2e\` 截图等 |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 生成 `release\win-unpacked\文火.exe`，目录 312,396,964 B（约 297.9 MB，24 个文件） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.11.0.exe`（95,837,535 B，约 95.8 MB，SHA-256 `4357c17be0ea21c374ce7fe275203673d8d04a128ce592a75458a0b146b8284a`） | `release\` |
| 绿色便携包 | `release\portable-stage-1.11.0\Wenhuo-1.11.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后以 7zr 最高压缩 | 生成 `release\Wenhuo-1.11.0-Portable.7z`（78,797,497 B，约 78.8 MB，顶层 `Wenhuo-1.11.0-Portable/`，24 个文件，SHA-256 `cf7b832015f6eec3e09e2efe550a1ac04bc01ff508bb019ad2a36dd27a3d7fa9`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5 步 `ALL PASSED`（版本断言 1.11.0） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.11.0](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.11.0) | 安装版与绿色版附件上传成功，匿名直链 HTTP 200；仓库 `private=false`；为释放配额已清理最早 `v1.5.0` 发行版二进制附件（源码归档保留） | 发行版附件 `Wenhuo-Setup-1.11.0.exe`、`Wenhuo-1.11.0-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.11.0.exe` 与 `Wenhuo-1.11.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-21，V1.11.0）

1. 设计与规范：新增 `ADR-0013-书稿重名编号与外部删除容错.md`（背景、备选、最终选择、影响面、回滚、已实现/未实现）；新增 REQ-070 / FEAT-057，扩写 REQ-013 验收标准；`21_数据结构与文件规范.md` 升 1.9，修正书稿文件夹重名规则为 `原名`→`002/003/004…`（历史 ` (2)` 不改名）并补 `book_registry` 失效登记自愈与移除语义，DDL/schema 未变。
2. 后端：`library.cjs` 新增 `duplicateOrdinalSuffix`，`uniqueFolderPath` 与 `exportAllData` 改用三位递增序号；新增 `getRegistryEntry`、`_isBookRegistrationUsable`、`pruneStaleRegistry`（关闭缓存、删失效登记、清 `lastOpenedBookId`），`listBooks`/`createBook`/`importAiTemplate`/`importAllData` 入口自愈；`getBook` 缺失文件夹抛 `BOOK_FOLDER_MISSING`；`main.cjs` `confirmDeleteBook` 重写为对失效文件夹弹「移除失效书稿记录」并 `unregisterBook`，不完整文件夹仍可整夹入回收站。
3. 前端：`ShelfView.vue` 删除提示区分失效移除与移入回收站；`api.ts` 返回类型补 `missing?`/`incomplete?`；`stores/app.ts` 打开书稿失败后自动刷新书架；`BookCard.vue` 增 `data-book-id`。
4. 回归与发布：`npx vite build` 成功（156 modules，index 247.03 kB / gzip 78.34 kB）；`node --test tests\storage.test.cjs` 14/14；`node tests\e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误，新增步骤 23–25）；`node tests\smoke-packaged.cjs` 5 步 `ALL PASSED`；`npm run check:repo` 输出 `PASS`；安装版与绿色便携版生成并上传 Gitee 发行版 `v1.11.0`。
5. 文档与素材：重渲染 V1.11.0 下载卡片；同步 README、CHANGELOG、AGENTS、KNOWN_ISSUES、docs/INDEX 与 00/01/10/11/12/20/21/22/23/30/31。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| V1.5.0 章纲与大纲导出 | 已完成 |
| V1.6.0 设定卡片体系与关系图谱 | 已完成 |
| V1.7.0 卷纲与合并导出 | 已完成 |
| V1.8.0 写作台顺手度升级（命令面板 / 排版速调 / F1 / 模板复制粘贴） | 已完成 |
| V1.9.0 流畅度与写作手感升级（输入减负 / 分包 / 今日进度 / 章纲视图修复） | 已完成 |
| V1.10.0 AI 书稿模板包（导出模板 / 三种导入 / 回滚 / 发布） | 已完成 |
| V1.11.0 书稿重名自动编号与外部删除容错（修复 / 测试 / 文档 / 发布） | 已完成 |