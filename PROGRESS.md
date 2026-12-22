# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-22 |
| 当前版本 | 文火 V1.13.0（`package.json`：`1.13.0`） |
| 当前阶段 | V1.13.0 打开书稿流畅度升级与设定卡片跨类型关联跳转（FEAT-059 / REQ-072 / ADR-0015）：`openBookById` 只等状态与当前章即切写作页，设定/灵感经 `books:aux` 后台单次加载；卡片目录、登记校验与封面按文件指纹缓存；同名跨类型关联按字段类型线索等优先级消歧并支持括号类型提示、文中提及/反向提及跳转与跨类型「关联」选择器；不改 schema、文件格式与快捷键；代码、回归、文档、双形态打包与 Gitee 发行版、GitHub 公开镜像同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-072 | 72 | 72 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-072 为 V1.13.0 打开书稿流畅度与设定跨类型关联跳转；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-059 | 59 | 59 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条、V1.6 1 条、V1.7 1 条、V1.8 1 条、V1.9 1 条、V1.10 1 条、V1.11 1 条、V1.12 1 条、V1.13 1 条；FEAT-059 为 V1.13.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-060 起、新增需求从 REQ-073 起登记（须先立 ADR） |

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
| V1.13.0 | FEAT-059：`openBookById` 只等状态与当前章即切写作页、`books:aux` 后台加载与载入/失败重试、卡片/登记校验/封面指纹缓存、`listCardTypes` 复用缓存、`openBook`/`reconcileRegistry` 单次落盘、同名跨类型关联消歧与括号类型提示、文中提及/反向提及跳转、跨类型「关联」选择器、`content-visibility` 卡片列表；`Wenhuo-Setup-1.13.0.exe` 与 `Wenhuo-1.13.0-Portable.7z` | 已完成 | 构建 + 存储 16/16 + 端到端全部阶段含步骤 28 + 打包冒烟 5 步 + 仓库审计 + Gitee 双附件 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.13.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（26 份 docs 与行数已重算） |
| L0 | `00_项目宪法.md`（1.2）、`01_术语表.md`（1.9）、`ADR-0001` → `ADR-0015` | 已完成（版本与日期同步 V1.13.0；新增 ADR-0015、TERM-48/49 与 REQ-072 关联） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（新增 REQ-072 / FEAT-059，修订 REQ-065 关联口径，优先级统计 36/32/4） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（`20` 新增 §4.8 并更新 §4.3 关联规则；`21` 无需改动（DDL/schema/文件格式未变）；`22` 增载入态、跨类型跳转、关联选择器与文中提及；`23` 更新测试 16 项、端到端 22–28、V1.13.0 产物与配额清理） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（设定关联说明更新为 V1.13.0 跨类型消歧、关联按钮与文中提及；FAQ 新增打开书稿流畅度说明） |

## 4. 验证记录（本轮 V1.13.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，156 modules transformed；分包输出 `index 255.99 kB (gzip 81.09 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 133.60 kB，无 >500 kB 告警 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 16/16 通过（新增第 16 项：卡片缓存、外部改动/删除感知、`loadBookAux`、登记校验缓存指纹失效与重绑、`getInfoId`） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 全部阶段 `ALL PASSED`，页面错误 0（版本断言 1.13.0；新增步骤 28 设定关联与辅助数据：`books:aux` 一次返回 6 卡与类型、跨类型同名跳转 `妖族境界/妖神境` 不误配未分类、事件详情「文中提及」跳转人物/境界、编辑江砚通过「关联」选择器追加 `破妄境（人族境界）`） | `.e2e\` 截图等 |
| 真实书稿基准 | 只读临时脚本（303 张设定卡片书稿） | 旧 `listCards` 113–148 ms / `listCardTypes` 117 ms；新 `listCards` 首次 147.7 ms、后续 5.6–7.3 ms，`listCardTypes` 7.2–9.8 ms，`openBook` 6.8–9.2 ms；关系边由 9 条增至 94 条，`unresolved=0` | 临时基准输出（不写入用户数据） |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 成功，24 个文件共 312,424,322 B（约 298.0 MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 成功，`Wenhuo-Setup-1.13.0.exe` 95,842,987 B（约 95.8 MB），SHA-256 `f5cb46145ba13369de9ea01beed369504683c4afc7d6d184173569bbd261617e` | `release\Wenhuo-Setup-1.13.0.exe` |
| 绿色便携包 | `release\portable-stage-1.13.0\Wenhuo-1.13.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后以 7za 最高压缩 | 成功，`Wenhuo-1.13.0-Portable.7z` 78,802,499 B（约 78.8 MB），顶层 `Wenhuo-1.13.0-Portable/`，24 个文件，SHA-256 `8a493775f1c396b49c3277c885cc5aaa9b3685eeac7fe28910f43c87f2e5d616` | `release\Wenhuo-1.13.0-Portable.7z` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5 步 `ALL PASSED`（版本断言 1.13.0，0 页面错误） | 第 1–5 步日志 |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`（提交前审计：跟踪 126 文件、未跟踪 1 文件即 ADR-0015、历史路径 126 条） | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 v1.13.0（release id `1493937`） | 已完成：上传前清理 `v1.7.0`（release id `1468561`）旧附件释放 1 GiB 配额；`Wenhuo-Setup-1.13.0.exe`（附件 id `4283309`，95,842,987 B）与 `Wenhuo-1.13.0-Portable.7z`（附件 id `4283343`，78,802,499 B）上传成功，双附件直链下载复核 SHA-256 与本地一致 | 发行版双附件 `https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.13.0` |
| GitHub 公开镜像 | 公开仓库 `keziea/wenhuo-writer` + 发行版 v1.13.0（release id `492378853`） | 已完成：推送 `master` 与 `v1.13.0` tag；双附件经 `curl` 二进制上传，API 返回大小与 `digest` 均与本地 SHA-256 一致 | `https://github.com/keziea/wenhuo-writer/releases/tag/v1.13.0` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.13.0.exe` 与 `Wenhuo-1.13.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-22，V1.13.0）

1. 设计与规范：新增 `ADR-0015-打开书稿流畅度与设定跨类型关联.md`（背景、真实 303 卡书稿根因、备选、最终选择、影响面、回滚、已实现/未实现）；新增 REQ-072 / FEAT-059，修订 REQ-065 关联口径；`01_术语表.md` 升 1.9 新增 TERM-48/49；`21` DDL/schema 与文件格式未变，无需改 `21`。
2. 后端：`library.cjs` 新增 `_cardsCache`/`_readCardsFromDir`/`_forgetCardCacheFile`/`_verifyCache`/`_readInfoIdForRegistry`/`loadBookAux`，`listCardTypes` 复用卡片缓存，`openBook`/`reconcileRegistry` 单次落盘，`getBook` 用 `BookStore.getInfoId`；`bookStore.cjs` 新增 `getInfoId` 与封面 `_coverCache`；`main.cjs` 新增 `books:aux` IPC（头注补 REQ-072/FEAT-059/ADR-0015）。
3. 前端：`stores/app.ts` 打开书稿分层加载与后台辅助数据、`auxLoading`/`auxLoadError`/`ensureAuxLoaded`/序号防串书、`clearCurrentBook` 复位；`api.ts` 新增 `BookAuxData`/`loadBookAux`；`AuxPanel.vue` 载入/错误态、重试与 `content-visibility`、打开编辑前确保数据；`cardRelations.ts` 统一消歧与文中提及/反向提及函数；`CardDetailModal.vue` 预计算字段链接并显示文中提及与反向提及；`CardEditorModal.vue` 跨类型「关联」选择器；`Icon.vue` 新增 `link` 图标。
4. 回归与发布：`npx vite build` 成功（156 modules，index 255.99 kB / gzip 81.09 kB）；`node --test tests\storage.test.cjs` 16/16；`node tests\e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误，新增步骤 28）；`node tests\smoke-packaged.cjs` 5 步 `ALL PASSED`；`npm run check:repo` 输出 `PASS`；安装版与绿色便携版生成并上传 Gitee 发行版 `v1.13.0`（上传前清理 `v1.7.0` 旧附件，双附件下载复核 SHA-256 一致），并同步推送 GitHub 公开镜像 `keziea/wenhuo-writer` 与发行版双附件（API digest 与本地 SHA-256 一致）。
5. 文档与素材：重渲染 V1.13.0 下载卡片；同步 README、CHANGELOG、AGENTS、KNOWN_ISSUES、docs/INDEX 与 00/01/10/11/12/20/22/23/30；`21`/`31` 经核对无需改动。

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
| V1.13.0 打开书稿流畅度升级与设定跨类型关联跳转（修复 / 测试 / 文档 / 发布） | 已完成 |