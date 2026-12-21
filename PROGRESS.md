# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-21 |
| 当前版本 | 文火 V1.12.0（`package.json`：`1.12.0`） |
| 当前阶段 | V1.12.0 书稿登记编号失配自愈、删除无条件兜底与建书链路加固（FEAT-058 / REQ-071 / ADR-0014）：按 `book_info.id` 重绑失配登记并清理失效/孤儿记录；删除覆盖幽灵卡、缺失文件夹、失配与损坏书稿，回收站不可用时二次确认永久删除；损坏书稿显示「无法读取」占位卡；开新书失败完整回滚、同路径冲突替换登记、Windows 保留设备名规避；书架窗口聚焦自动刷新；不改 schema、文件格式与快捷键；代码、回归、文档、双形态打包与 Gitee 发行版同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-071 | 71 | 71 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-071 为 V1.12.0 登记失配自愈、删除兜底与建书加固，REQ-013 扩写删除验收；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-058 | 58 | 58 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条、V1.6 1 条、V1.7 1 条、V1.8 1 条、V1.9 1 条、V1.10 1 条、V1.11 1 条、V1.12 1 条；FEAT-058 为 V1.12.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-059 起、新增需求从 REQ-072 起登记（须先立 ADR） |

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
| V1.12.0 | FEAT-058：登记编号失配按 `book_info.id` 重绑（`reconcileRegistry`）与损坏占位卡、`forgetBook` 无条件删除兜底（幽灵/缺失/失配/损坏，回收站不可用二次确认永久删除）、开新书失败完整回滚与保留设备名规避、书架窗口聚焦自动刷新；`Wenhuo-Setup-1.12.0.exe` 与 `Wenhuo-1.12.0-Portable.7z` | 已完成 | 构建 + 存储 15/15 + 端到端全部阶段含步骤 26–27 + 打包冒烟 5 步 + 仓库审计 + Gitee 双附件 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.12.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（25 份 docs 与行数已重算） |
| L0 | `00_项目宪法.md`（1.2）、`01_术语表.md`（1.8）、`ADR-0001` → `ADR-0014` | 已完成（版本与日期同步 V1.12.0；新增 ADR-0014、TERM-46/47 与 REQ-071 关联） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（新增 REQ-071 / FEAT-058，REQ-013 扩写删除验收，优先级统计 36/31/4） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（`21` 升 1.10 补保留设备名、`reconcileRegistry`/`forgetBook` 与损坏占位语义，DDL/schema 未变；`22` 增损坏占位「无法读取」与聚焦刷新；`23` 更新测试 15 项、端到端 22–27、V1.12.0 产物与配额清理） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（外部删除 FAQ 更新为 V1.12.0 无条件删除兜底、聚焦刷新与占位卡；快捷键与备份章节补自愈/删除兜底） |

## 4. 验证记录（本轮 V1.12.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，156 modules transformed；分包输出 `index 248.07 kB (gzip 78.60 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 130.25 kB，无 >500 kB 告警 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 15/15 通过（新增第 15 项：登记 `book_id` 与 `book_info.id` 失配后 `listBooks` 重绑、`lastOpenedBookId` 同步、`getBook` 自愈抛 `BOOK_ID_REKEYED`、`forgetBook` 不抛错、损坏 `book.sqlite` 返回 `broken:true` 占位卡、`CON`/`nul.txt` 保留名、父目录为文件、封面非法建书失败回滚且同名可重试） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 全部阶段 `ALL PASSED`，页面错误 0（版本断言 1.12.0；新增步骤 26 登记编号失配自愈：改写 `.e2e/userdata/library.sqlite` 登记 `book_id` 后重启断言改绑；步骤 27 外部删除后删除：`rmSync` 删夹后右键删除弹「移除失效书稿记录」、提示「书稿文件夹已不存在，已从书架移除记录」、卡片消失、`books:list` 无残留） | `.e2e\` 截图等 |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 生成 `release\win-unpacked\文火.exe`，目录 312,407,116 B（约 297.9 MB，24 个文件） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.12.0.exe`（95,839,438 B，约 95.8 MB，SHA-256 `9a637f9bafdd81a58270c3c1c27c6d0acd17fe46b0e9c8bcfa9b5c0f8e3c6396`） | `release\` |
| 绿色便携包 | `release\portable-stage-1.12.0\Wenhuo-1.12.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后以 7za 最高压缩 | 生成 `release\Wenhuo-1.12.0-Portable.7z`（78,799,561 B，约 78.8 MB，顶层 `Wenhuo-1.12.0-Portable/`，24 个文件，SHA-256 `af5f5c5dc2c5eb2e32e4e95128898eb30a91043f5d518995ccf1ac6902272646`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5 步 `ALL PASSED`（版本断言 1.12.0） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.12.0](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.12.0) | 安装版与绿色版附件上传成功，匿名直链 HTTP 200；仓库 `private=false`；为释放配额已清理最早 `v1.6.0` 发行版二进制附件（源码归档保留） | 发行版附件 `Wenhuo-Setup-1.12.0.exe`、`Wenhuo-1.12.0-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.12.0.exe` 与 `Wenhuo-1.12.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-21，V1.12.0）

1. 设计与规范：新增 `ADR-0014-书稿登记失配自愈与删除兜底.md`（背景、真实故障态取证、备选、最终选择、影响面、回滚、已实现/未实现）；新增 REQ-071 / FEAT-058，扩写 REQ-013 验收；`01_术语表.md` 升 1.8 新增 TERM-46/47；`21` 升 1.10 补保留设备名、`reconcileRegistry`/`forgetBook` 与损坏占位语义，DDL/schema 未变。
2. 后端：`library.cjs` 新增 `readBookInfoIdFromFolder`、`pathKey`、`reconcileRegistry`（`pruneStaleRegistry` 别名，逐行清失效/按 `book_info.id` 重绑/损坏书稿返回 `broken:true` 占位卡/清孤儿 `lastOpenedBookId`）并接入 `listBooks`/`createBook`/`importBookFolder`/`importAllData`/`importAiTemplate`/`exportAllData`/`runAutoBackup`；`getBook` 失配自愈抛 `BOOK_ID_REKEYED`；新增 `forgetBook(bookId, folderPath)` 并无条件清理编号+路径关联登记/缓存/上次打开，`_register` 同路径冲突替换；`sanitizeFileName` 追加 Windows 保留设备名 `_`；`createBook` 自愈/父目录为文件中文报错/全程失败回滚；`importBookFolder`、`importAiTemplate` 改用 `_register`；`main.cjs` `confirmDeleteBook` 重写为幽灵卡直接移除、缺失文件夹确认后 `forgetBook`、存在则 `shell.trashItem`、回收站不可用二次确认后 `fs.rmSync` 并统一 `forgetBook`。
3. 前端：`ShelfView.vue` 窗口聚焦 250ms 防抖刷新、删除失败先刷新再提示、损坏卡提示与永久删除提示；`BookCard.vue`/`BookRow.vue` 显示 `.badge.broken`「无法读取」与「右键可删除，或从备份恢复」；`api.ts` 增 `broken?`/`brokenReason?`/`orphan?`/`permanent?`；`style.css` 增 `.badge.broken`。
4. 回归与发布：`npx vite build` 成功（156 modules，index 248.07 kB / gzip 78.60 kB）；`node --test tests\storage.test.cjs` 15/15；`node tests\e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误，新增步骤 26–27）；`node tests\smoke-packaged.cjs` 5 步 `ALL PASSED`；`npm run check:repo` 输出 `PASS`；安装版与绿色便携版生成并上传 Gitee 发行版 `v1.12.0`。
5. 文档与素材：重渲染 V1.12.0 下载卡片；同步 README、CHANGELOG、AGENTS、KNOWN_ISSUES、docs/INDEX 与 00/01/10/11/12/20/21/22/23/30/31。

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
| V1.12.0 登记失配自愈、删除无条件兜底与建书链路加固（修复 / 测试 / 文档 / 发布） | 已完成 |