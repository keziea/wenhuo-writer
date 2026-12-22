# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-22 |
| 当前版本 | 文火 V1.14.1（`package.json`：`1.14.1`） |
| 当前阶段 | V1.14.1 撤回自定义鼠标指针并恢复系统标准文本指针（FEAT-060 修正 / REQ-073 / ADR-0017）：删除四主题 `--cursor-writer` 自定义 SVG I-beam 指针，恢复 `cursor: text`；保留 V1.14.0 高对比文本光标、占位与选区改进；不改 schema、目录模板、文件格式与快捷键；代码、回归、文档、双形态打包、Gitee 发行版发布（release id `1494617`）与 GitHub 公开镜像同步（release id `492502592`）全部完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-073 | 73 | 73 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-073 为四主题写作区光标可见性与界面细节打磨（V1.14.0 实施，V1.14.1 按 ADR-0017 撤回自定义鼠标指针口径）；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-060 | 60 | 60 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条、V1.6 1 条、V1.7 1 条、V1.8 1 条、V1.9 1 条、V1.10 1 条、V1.11 1 条、V1.12 1 条、V1.13 1 条、V1.14 1 条；FEAT-060 为 V1.14.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-061 起、新增需求从 REQ-074 起登记（须先立 ADR） |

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
| V1.13.0 | FEAT-059：`openBookById` 只等状态与当前章即切写作页、`books:aux` 后台加载与载入/失败重试、卡片/登记校验/封面指纹缓存、`listCardTypes` 复用缓存、`openBook`/`reconcileRegistry` 单次落盘、同名跨类型关联消歧与括号类型提示、文中提及/反向提及跳转、跨类型「关联」选择器、`content-visibility` 卡片列表；`Wenhuo-Setup-1.13.0.exe` 与 `Wenhuo-1.13.0-Portable.7z` | 已完成 | 构建 + 存储 16/16 + 端到端全部阶段含步骤 28 + 打包冒烟 5 步 + 仓库审计 + Gitee + GitHub 双附件 |
| V1.14.0 | FEAT-060：四主题 `--caret` 高对比文本光标（对比度 9.0–14.6）、`--text-placeholder` 高对比占位与聚焦隐藏、`::selection` 文字色 `--text-strong`、浅色主题 `--text-faint`/`--text-muted` 提亮、书名/搜索/命令面板/AI 模板占位统一；V1.14.0 曾加 `--cursor-writer` 自定义 SVG 指针，已在 V1.14.1 撤回；`Wenhuo-Setup-1.14.0.exe` 与 `Wenhuo-1.14.0-Portable.7z` | 已完成 | 构建 + 存储 16/16 + 端到端全部阶段含步骤 29 + 打包冒烟 5 步 + 仓库审计 + Gitee/GitHub 发布 |
| V1.14.1 | FEAT-060 修正（ADR-0017）：删除 `--cursor-writer` 四段 data URI SVG，全局与 `EditorPane.vue` 写作纸页/轻预览/源码/章纲/卷纲/章节名全部恢复 `cursor: text` 系统标准指针；保留 `--caret`/`--text-placeholder`/聚焦隐藏/`::selection`/浅色提亮；步骤 29 指针断言改 `=== 'text'`；`Wenhuo-Setup-1.14.1.exe` 与 `Wenhuo-1.14.1-Portable.7z` | 已完成 | 构建 + 存储 16/16 + 端到端全部阶段含步骤 29 + 打包冒烟 5 步 + 仓库审计 + Gitee/GitHub 发布见下表 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.14.1 已同步；`CHANGELOG_ARCHIVE.md` 接收最旧 `1.4.1` 条目） |
| 索引 | `docs/INDEX.md` | 已完成（27 份 docs 与行数已重算） |
| L0 | `00_项目宪法.md`（1.3）、`01_术语表.md`（2.0）、`ADR-0001` → `ADR-0017` | 已完成（版本与日期同步 V1.14.1；新增 ADR-0017，ADR-0016 追加修订说明） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（REQ-073 / FEAT-060 验收口径按 ADR-0017 修正；`12` 新增 V1.14.1 行） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（`20` §4.9 改为 `cursor: text`；`21` 无需改动（DDL/schema/文件格式未变）；`22` 删除 `--cursor-writer` 说明；`23` 更新步骤 29 断言、版本断言与 V1.14.1 产物） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（光标说明与 FAQ 改为系统标准文本指针 + 高对比文本插入光标；31 更新 V1.14.1 口径） |

## 4. 验证记录（本轮 V1.14.1 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，156 modules transformed；分包输出 `index 255.99 kB (gzip 81.09 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 134.88 kB (gzip 22.40 kB)，无 >500 kB 告警 | `dist/`、`%TEMP%\wenhuo-build-v141.log` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 16/16 通过（存储层本轮未改） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 全部阶段 `ALL PASSED`，页面错误 0（版本断言 1.14.1；步骤 29 四主题写作区：文本光标对比度 `ember:13.9 / ink:14.6 / parchment:9.2 / mist:9.0`，鼠标指针计算值为 `text`，空章占位聚焦隐藏/失焦可见、占位文字对比度 ≥ 4.5 全部通过） | `%TEMP%\wenhuo-e2e-v141.log`、`.e2e\` |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 成功，24 个文件共 312,425,598 B（约 298.0 MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 成功，`Wenhuo-Setup-1.14.1.exe` 95,843,164 B（约 95.8 MB），SHA-256 `daa2d914532339672fe676ebd2f55bff2e02e77a00edf5ca2853aa7c1073a733` | `release\Wenhuo-Setup-1.14.1.exe` |
| 绿色便携包 | `release\portable-stage-1.14.1\Wenhuo-1.14.1-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后以 7z 最高压缩 | 成功，`Wenhuo-1.14.1-Portable.7z` 80,840,002 B（约 80.8 MB），顶层 `Wenhuo-1.14.1-Portable/`，24 个文件，SHA-256 `539bcf9394378c1f0e4e94404989e1847daf1a0f0d0e41d24b9c960fa5a79e57` | `release\Wenhuo-1.14.1-Portable.7z` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5 步 `ALL PASSED`（版本断言 1.14.1，0 页面错误） | `%TEMP%\wenhuo-smoke-v141.log` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`（提交前审计：跟踪 128 文件、未跟踪 1 文件即 ADR-0017；提交后共 129 个跟踪文件，历史 129 条路径） | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 v1.14.1（release id `1494617`） | 已完成：上传前清理最早 `v1.9.0`（release id `1469053`）双附件（id `4204491`/`4204515`，HTTP 204）释放 1 GiB 配额；`Wenhuo-Setup-1.14.1.exe`（附件 id `4285377`，95,843,164 B）与 `Wenhuo-1.14.1-Portable.7z`（附件 id `4285398`，80,840,002 B）上传成功，匿名直链 HTTP 200 且 SHA-256 与本地一致 | `https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.14.1` |
| GitHub 公开镜像 | 公开仓库 `keziea/wenhuo-writer` + 发行版 v1.14.1（release id `492502592`） | 已完成：推送 `master`（`e0b28cc..14152a7`）与 `v1.14.1` tag；`Wenhuo-Setup-1.14.1.exe`（asset id `920549469`）与 `Wenhuo-1.14.1-Portable.7z`（asset id `920556022`）经 `curl` 二进制上传，API 返回大小与 `digest` 均与本地 SHA-256 一致 | `https://github.com/keziea/wenhuo-writer/releases/tag/v1.14.1` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.14.1.exe` 与 `Wenhuo-1.14.1-Portable.7z`。

## 5. 本轮改动摘要（2026-12-22，V1.14.1）

1. 设计与规范：新增 `ADR-0017-撤回自定义鼠标指针恢复系统标准文本指针.md`，ADR-0016 追加修订说明；修正 REQ-073/FEAT-060 验收口径；`12` 新增 V1.14.1 行；`21` DDL/schema 与文件格式未变，无需改 `21`。
2. 前端视觉：`src/style.css` 删除四主题 `--cursor-writer` 四段 data URI，全局文本输入改 `cursor: text`；`EditorPane.vue` 纸页/ProseMirror/章节名/源码/章纲/卷纲改 `cursor: text`；`--caret`/`--text-placeholder`/聚焦隐藏/`::selection`/浅色提亮保持不变；六个源/测试文件顶注补 ADR-0017 并去除「自定义鼠标指针」描述。
3. 测试：`tests/e2e.cjs` 版本断言 1.14.1，步骤 29 四处鼠标指针断言改为计算样式严格等于 `text`，日志文案更新；`tests/smoke-packaged.cjs` 版本断言 1.14.1；`package.json`/`package-lock.json` 升至 1.14.1。
4. 回归与打包：`npx vite build` 成功（156 modules，CSS 134.88 kB）；存储层 16/16；端到端全部阶段 `ALL PASSED`（0 页面错误）；`npm run build`/`npm run dist`/绿色便携 `.7z` 生成并跑打包冒烟 5 步 `ALL PASSED`；下载卡片重渲染为 V1.14.1。
5. 发布与文档：安装版与绿色便携版发布 Gitee 发行版 `v1.14.1`（release id `1494617`，上传前清理 `v1.9.0` 旧附件，双附件匿名直链复核 SHA-256 一致）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`（release id `492502592`，API digest 与本地 SHA-256 一致）；同步 README、CHANGELOG、CHANGELOG_ARCHIVE、AGENTS、KNOWN_ISSUES、docs/INDEX 与 00/01/10/11/12/20/22/23/30/31。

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
| V1.14.0 四主题写作区光标可见性与界面细节打磨（修复 / 测试 / 文档 / 发布） | 已完成 |
| V1.14.1 撤回自定义鼠标指针并恢复系统标准文本指针（修复 / 测试 / 文档 / 发布） | 已完成 |