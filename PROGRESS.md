# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-22 |
| 当前版本 | 文火 V1.15.1（`package.json`：`1.15.1`） |
| 当前阶段 | V1.15.1 按 ADR-0020 修复「字数变化不跟手」（REQ-038、REQ-074 / FEAT-018、FEAT-061）：ProseMirror `docChanged` 用纯文本同帧计数，`stores/app.ts` 乐观同步 `writingStats` 的总字数/今日净写字数/每日记录/当前书稿行，保存刷新合并未保存增量且保存返回不回退实时值；不改数据库 schema、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键；代码、测试、文档、双形态打包与 Gitee/GitHub 发布 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-074 | 74 | 74 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-074 写作统计于 V1.15.0 落地、V1.15.1 补齐即时字数联动；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-061 | 61 | 61 | 0 | 0 | V0.1 18、V0.2 7、V0.3 4、V0.4 7、V1.0 9、V1.2 3、V1.3 1、V1.4 1、V1.5 1、V1.6 1、V1.7 1、V1.8 1、V1.9 1、V1.10 1、V1.11 1、V1.12 1、V1.13 1、V1.14 1、V1.15 1；全部「已完成」 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-062 起、新增需求从 REQ-075 起登记（须先立 ADR） |

## 2. 版本进度

| 版本 | 功能范围 | 状态 | 验证 |
|---|---|---|---|
| V0.1 – V1.10.0 | 书架、开新书、目录树、编辑器、自动保存、字数、状态不锁稿、回收站、快照、检索替换、辅助面板、多格式导出、备份/迁移、四主题、离线、安装向导；章纲、设定卡片与图谱、卷纲与局部库 v3、顺手工具、流畅度、AI 书稿模板包 | 已完成 | 构建 + 存储 + 端到端 + 冒烟 + 审计 + Gitee（详见 `CHANGELOG.md` / `CHANGELOG_ARCHIVE.md`） |
| V1.11.0 – V1.12.0 | FEAT-057/058：同名书稿自动编号 `002/003/004…`、外部删除容错、登记按 `book_info.id` 自愈重绑、`forgetBook` 无条件删除兜底、损坏占位卡、建书失败完整回滚、书架聚焦刷新 | 已完成 | 构建 + 存储 14/14→15/15 + 端到端步骤 23–27 + 冒烟 + 审计 + Gitee |
| V1.13.0 | FEAT-059：打开书稿只等状态与当前章、`books:aux` 后台加载、卡片/登记/封面指纹缓存、设定跨类型同名消歧与文中提及/反向提及跳转、跨类型「关联」选择器 | 已完成 | 构建 + 存储 16/16 + 端到端步骤 28 + 冒烟 + 审计 + Gitee/GitHub |
| V1.14.0 – V1.14.2 | FEAT-060：四主题 `--caret`/`--text-placeholder`、聚焦隐藏占位、`::selection`、浅色提亮；撤回大号自定义指针后改为四主题 16×24 标准比例高对比 `--cursor-text` 规避系统单色 I-beam 瞬时发白 | 已完成 | 构建 + 存储 16/16 + 端到端步骤 29 + 冒烟 + 审计 + Gitee/GitHub |
| V1.15.0 | FEAT-061：本机写作统计台账 `<userData>/writing-stats.json`；每日净写字数总字数对账（可正可负）、每日写作时长（60 秒空闲阈值、约 5 秒批量落盘、关窗同步落盘）、全部书稿当前总字数、各书稿字数列表、按日历史、`WritingStatsModal.vue` 与书架/底栏双入口、旧 `wenhuo:daily-words` 一次性迁移；`Wenhuo-Setup-1.15.0.exe` 与 `Wenhuo-1.15.0-Portable.7z` | 已完成 | 构建 + 存储 17/17 + 端到端步骤 30（锁屏环境临时副本 `ALL PASSED`，0 页面错误）+ 打包冒烟前 4 步 + 审计 + Gitee/GitHub |
| V1.15.1 | ADR-0020 即时字数联动：`wordCount.ts` 拆出 `countPlainWords`；`EditorPane.vue` ProseMirror `docChanged` 纯文本同帧计数并调用 `store.updateLiveWordCount`；`stores/app.ts` 新增 `adjustStatsForWordDelta`/`updateLiveWordCount` 乐观同步总字数/今日净写字数/每日记录/当前书稿行，`applyWritingStats` 合并 `liveWordDelta`，`flushSave` 保存返回不回退实时字数；`Wenhuo-Setup-1.15.1.exe` 与 `Wenhuo-1.15.1-Portable.7z` | 已完成 | 构建 + 存储 17/17 + 端到端全部阶段（步骤 30 新增 500ms 内四栏即时联动，0 页面错误）+ 打包冒烟 5/5 + 审计 + Gitee/GitHub |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.15.1 全部同步；`CHANGELOG.md` 299 行、归档 299 行，均 ≤300） |
| 索引 | `docs/INDEX.md` | 已完成（含 ADR-0020 行、V1.15.1 摘要与全部文档最新行数） |
| L0 | `00_项目宪法.md`（1.4）、`01_术语表.md`（2.1）、`ADR-0001` → `ADR-0020` | 已完成（新增 ADR-0020-写作字数即时联动；00/01 结构未变） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（修订 REQ-074/REQ-038 与 FEAT-061/FEAT-018 实现口径与验收，`12` 新增 V1.15.1 段） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（`20` §4.10 补充即时字数链路；`22` 底栏/弹窗/已实现补即时联动；`23` 更新 17 项测试、步骤 30、版本与 V1.15.1 产物；`21` 无数据结构变化） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（`30` 底栏统计 FAQ 补充即时联动说明与已实现栏；`31` 备份格式未变） |

## 4. 验证记录（V1.15.1）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，159 modules；`index 265.66 kB (gzip 84.31 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 140.53 kB (gzip 23.36 kB)，无 >500 kB 告警 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 17/17 通过 | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs`（原版，未锁屏，系统剪贴板可用） | 全部阶段 `ALL PASSED`（0 页面错误，版本断言 1.15.1；步骤 30 新断言：输入 9 字后 500ms 内底栏本章/本卷/全书/今日同增 9、退格 4 次四栏即时减 4，落盘后 `stats:get` 一致） | 命令行输出、`.e2e\06-writing-stats.png` |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 成功，24 个文件共 312,453,497 B（约 298.0 MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 成功，`Wenhuo-Setup-1.15.1.exe` 95,849,523 B（约 95.8 MB），SHA-256 `c82e172673c3b7fdeda4e64e063a4df8070ec951e5d7a86be4be482612b86b20` | `release\Wenhuo-Setup-1.15.1.exe` |
| 绿色便携包 | `release\portable-stage-1.15.1\Wenhuo-1.15.1-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后 7z 最高压缩 | 成功，`Wenhuo-1.15.1-Portable.7z` 80,846,600 B（约 80.8 MB），顶层 `Wenhuo-1.15.1-Portable/`，24 个文件，SHA-256 `89aae6f7eb6f4dfe2fc2939c73982f719f495cec1ba2b6e70a98987cc836b44c` | `release\Wenhuo-1.15.1-Portable.7z` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5/5 `ALL PASSED`（版本断言 1.15.1；启动、离线拦截、空书名开新书、自动保存且正文不入库与 `stats:get` 断言、Ctrl+K/剪贴板/AI 模板提示词 IPC） | 命令行输出 |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`（见发布前执行输出） | 命令行输出 |
| 下载卡片 | `%TEMP%\wenhuo-cards\capture.cjs` 重渲染 | 成功，V1.15.1 文案 | `docs\assets\readme\download-setup.png`、`download-portable.png` |
| Gitee 公开发布 | 公开仓库 + 发行版 `v1.15.1` | 发布后核对：双附件直链 HTTP 200、长度与 SHA-256 与本地一致 | `https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.15.1` |
| GitHub 公开镜像 | 公开仓库 `keziea/wenhuo-writer` + 发行版 `v1.15.1` | 发布后核对：`master` 与 tag `v1.15.1`、双附件 `state=uploaded` 且 `digest` 与本地一致 | `https://github.com/keziea/wenhuo-writer/releases/tag/v1.15.1` |

> 说明：历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.15.1.exe` 与 `Wenhuo-1.15.1-Portable.7z`。

## 5. 本轮改动摘要（2026-12-22，V1.15.1）

1. 设计与规范：新增 ADR-0020「写作字数即时联动」（背景、备选方案、最终选择、影响面、回滚、已实现/未实现）；修订 REQ-038/REQ-074 与 FEAT-018/FEAT-061；`12` 新增 V1.15.1 段；同步 10/11/12/20/22/23/30、README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES（新增 DOC-CONFLICT-030）、docs/INDEX。
2. 前端核心：`wordCount.ts` 导出 `countPlainWords`；`EditorPane.vue` `dispatchTransaction` 在 `docChanged` 时用 `textBetween` 纯文本同帧计数，`pendingDocWordCount` 供 80ms 后 `commitPendingDoc` 复用，不再每键序列化 Markdown；`stores/app.ts` 新增 `adjustStatsForWordDelta`/`updateLiveWordCount`（同步 `currentWordCount`、`writingStats.totalWords/todayWords/daily/books`），`queueSave` 即时联动，`applyWritingStats` 合并 `liveWordDelta`，`flushSave` 仅在提交后未再输入时回填 `res.wordCount`；`WritingStatsModal.vue` 直接读取 store 同帧响应。
3. 测试与产物：`tests/e2e.cjs` 步骤 30 新增 500ms 内四栏即时联动断言与退格即时减少断言、版本断言改 1.15.1；`tests/smoke-packaged.cjs` 版本断言改 1.15.1；`package.json`/`package-lock.json` 升 1.15.1；下载卡片重渲染为 V1.15.1；安装版 95,849,523 B、便携包 80,846,600 B，哈希见 §4；Gitee 与 GitHub 双发布。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| V1.5.0 – V1.14.2 历次版本（章纲、设定卡片、卷纲、顺手工具、流畅度、AI 模板、重名编号/删除兜底、打开流畅度/跨类型关联、四主题光标与指针修正） | 已完成 |
| V1.15.0 写作统计（实现 / 测试 / 文档 / 双形态打包 / Gitee 与 GitHub 发布） | 已完成 |
| V1.15.1 即时字数联动（实现 / 测试 / 文档 / 双形态打包 / Gitee 与 GitHub 发布） | 已完成 |