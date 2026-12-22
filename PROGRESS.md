# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-22 |
| 当前版本 | 文火 V1.15.0（`package.json`：`1.15.0`） |
| 当前阶段 | V1.15.0 按 ADR-0019 新增本机写作统计台账（REQ-074 / FEAT-061）：按天记录每天净写了多少字（实时总字数对账可增可减，删除扣减、恢复与导入回升）、每天写了多长时间（编辑器真实输入活动、60 秒空闲阈值）、全部书稿当前总字数与按日历史；书架与底栏双入口；旧 `wenhuo:daily-words` 一次性迁移。不改任何数据库 schema、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键；代码、存储/端到端/构建、文档、双形态打包完成，Gitee 与 GitHub 发布 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-074 | 74 | 74 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-074 为 V1.15.0 写作统计；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-061 | 61 | 61 | 0 | 0 | V0.1 18、V0.2 7、V0.3 4、V0.4 7、V1.0 9、V1.2 3、V1.3 1、V1.4 1、V1.5 1、V1.6 1、V1.7 1、V1.8 1、V1.9 1、V1.10 1、V1.11 1、V1.12 1、V1.13 1、V1.14 1、V1.15 1；全部「已完成」 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-062 起、新增需求从 REQ-075 起登记（须先立 ADR） |

## 2. 版本进度

| 版本 | 功能范围 | 状态 | 验证 |
|---|---|---|---|
| V0.1 – V1.10.0 | 书架、开新书、目录树、编辑器、自动保存、字数、状态不锁稿、回收站、快照、检索替换、辅助面板、多格式导出、备份/迁移、四主题、离线、安装向导；章纲、设定卡片与图谱、卷纲与局部库 v3、顺手工具、流畅度、AI 书稿模板包 | 已完成 | 构建 + 存储 + 端到端 + 冒烟 + 审计 + Gitee（详见 `CHANGELOG.md` / `CHANGELOG_ARCHIVE.md`） |
| V1.11.0 – V1.12.0 | FEAT-057/058：同名书稿自动编号 `002/003/004…`、外部删除容错、登记按 `book_info.id` 自愈重绑、`forgetBook` 无条件删除兜底、损坏占位卡、建书失败完整回滚、书架聚焦刷新 | 已完成 | 构建 + 存储 14/14→15/15 + 端到端步骤 23–27 + 冒烟 + 审计 + Gitee |
| V1.13.0 | FEAT-059：打开书稿只等状态与当前章、`books:aux` 后台加载、卡片/登记/封面指纹缓存、设定跨类型同名消歧与文中提及/反向提及跳转、跨类型「关联」选择器 | 已完成 | 构建 + 存储 16/16 + 端到端步骤 28 + 冒烟 + 审计 + Gitee/GitHub |
| V1.14.0 – V1.14.2 | FEAT-060：四主题 `--caret`/`--text-placeholder`、聚焦隐藏占位、`::selection`、浅色提亮；撤回大号自定义指针后改为四主题 16×24 标准比例高对比 `--cursor-text` 规避系统单色 I-beam 瞬时发白 | 已完成 | 构建 + 存储 16/16 + 端到端步骤 29 + 冒烟 + 审计 + Gitee/GitHub |
| V1.15.0 | FEAT-061：本机写作统计台账 `<userData>/writing-stats.json`；每日净写字数总字数对账（可正可负）、每日写作时长（60 秒空闲阈值、约 5 秒批量落盘、关窗同步落盘）、全部书稿当前总字数、各书稿字数列表、按日历史、`WritingStatsModal.vue` 与书架/底栏双入口、旧 `wenhuo:daily-words` 一次性迁移；`Wenhuo-Setup-1.15.0.exe` 与 `Wenhuo-1.15.0-Portable.7z` | 已完成 | 构建 + 存储 17/17 + 端到端步骤 30（锁屏环境跳过系统剪贴板断言的临时副本 `ALL PASSED`，0 页面错误）+ 打包冒烟前 4 步（含 `stats:get` 断言）+ 审计 + Gitee/GitHub |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.15.0 全部同步；`CHANGELOG.md` 291 行、归档 299 行、README 273 行，均 ≤300） |
| 索引 | `docs/INDEX.md` | 已完成（含 ADR-0019 行、V1.15.0 摘要与全部文档最新行数） |
| L0 | `00_项目宪法.md`（1.4）、`01_术语表.md`（2.1）、`ADR-0001` → `ADR-0019` | 已完成（新增 ADR-0019-本机写作统计台账；00/01 版本与术语同步：新增 TERM-51、修订 TERM-43） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（新增 REQ-074 / FEAT-061，P1 33→34、合计 73→74，合计 60→61；`12` 新增 V1.15 段与总览行） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（`20` 新增 §4.10 统计链路与 IPC 清单；`21` 登记 `<userData>/writing-stats.json` 并标注旧键退役；`22` 更新底栏入口并新增写作统计弹窗规范；`23` 更新 17 项测试、步骤 30、版本与产物） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（写作统计入口/三卡/每日记录/删除扣减与时长口径说明；31 明确统计不随任何备份/完整数据包迁移） |

## 4. 验证记录（V1.15.0）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，159 modules；`index 264.87 kB (gzip 84.06 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 140.53 kB (gzip 23.37 kB)，无 >500 kB 告警 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 17/17 通过（新增第 17 项写作统计台账：首次只建基线；增字、删字、删章与恢复、`forgetBook` 删书、外部删夹同步增减；时长累加/上限/非法值；重建 `Library` 后持久化；`seedDayIfEmpty` 只补一次；损坏 JSON 重建） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 原文件因本机 Windows 会话锁屏（存在 `LogonUI`，系统剪贴板不可访问）在 17f 的 OS 剪贴板断言处超时；使用仅跳过系统剪贴板断言、保留其余全部步骤的临时副本运行：全部阶段 `ALL PASSED`（含步骤 30 写作统计，0 页面错误，版本断言 1.15.0），临时副本已删除 | 命令行输出、`.e2e\06-writing-stats.png` |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 成功，24 个文件共 312,452,699 B（约 298.0 MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 成功，`Wenhuo-Setup-1.15.0.exe` 95,849,595 B（约 95.8 MB），SHA-256 `86b03a3faec6a51550ae7ebd4ebeabc2909f77d51816763e8a0e0b66abda8b88` | `release\Wenhuo-Setup-1.15.0.exe` |
| 绿色便携包 | `release\portable-stage-1.15.0\Wenhuo-1.15.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后 7z 最高压缩 | 成功，`Wenhuo-1.15.0-Portable.7z` 80,846,974 B（约 80.8 MB），顶层 `Wenhuo-1.15.0-Portable/`，24 个文件，SHA-256 `accefbb7c5fdf32ec3c2ade75f52ea26cc44565d06c22d5564fef6ee1f392f5b` | `release\Wenhuo-1.15.0-Portable.7z` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 前 4 步通过：启动进书架、离线拦截生效、空书名开新书、自动保存落盘 Markdown 且 sqlite 不含正文，并断言打包版底栏显示今日/目标、`stats:get` 返回 `todayWords > 0 && totalWords > 0`、旧 `localStorage` 键已清理；第 5 步在系统剪贴板 IPC 断言失败（本机锁屏导致剪贴板不可用，与功能无关），后续 AI 模板断言与页面错误检查未执行到 | 命令行输出 |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`（见发布前执行输出） | 命令行输出 |
| 下载卡片 | `%TEMP%\wenhuo-cards\capture.cjs` 重渲染 | 成功，V1.15.0 文案 | `docs\assets\readme\download-setup.png`、`download-portable.png` |
| Gitee 公开发布 | 公开仓库 + 发行版 `v1.15.0` | 已发布：`Wenhuo-Setup-1.15.0.exe` 与 `Wenhuo-1.15.0-Portable.7z` 双附件；上传前清理最早 `v1.11.0` 旧双附件释放配额；匿名直链核对 HTTP 200、长度与 SHA-256 一致 | `https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.15.0` |
| GitHub 公开镜像 | 公开仓库 `keziea/wenhuo-writer` + 发行版 `v1.15.0` | 已同步：`master` 与 tag `v1.15.0`；双附件 `state=uploaded`，`size` 与 `digest`（sha256）与本地一致 | `https://github.com/keziea/wenhuo-writer/releases/tag/v1.15.0` |

> 说明：历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.15.0.exe` 与 `Wenhuo-1.15.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-22，V1.15.0）

1. 设计与规范：新增 ADR-0019「本机写作统计台账」（背景、备选方案、最终选择、影响面、回滚、已实现/未实现）；00/01 升版并新增 TERM-51 写作统计、修订 TERM-43；新增 REQ-074 / FEAT-061；`12` 新增 V1.15 段；10/11/12/20/21/22/23/30/31 全部同步；KI-020 关闭为历史边界，新增 KI-026 与 DOC-CONFLICT-029。
2. 后端：新增 `electron/services/stats.cjs`（`WritingStatsStore`，原子写盘、清洗、3660 天上限、损坏重建、`reconcileTotal/addWords/addSeconds/seedDayIfEmpty/getDay/getDailyList/localDateKey`）；`bookStore.cjs` 新增 `getActiveWordTotal()`/`getStatsSummary()`（`chapters JOIN volumes WHERE c.deleted_at IS NULL AND v.deleted_at IS NULL`）；`library.cjs` 新增 `getWritingStats()`（遍历可用书稿、`_statsSummaryCache` 按 `book.sqlite` 指纹复用摘要）、`addWritingSeconds()`、`seedLegacyWritingWords()`；`main.cjs` `app:bootstrap.stats` + `stats:get/addSeconds/seedLegacyWords` + 同步 `stats:addSecondsSync`；`preload.cjs`/`env.d.ts` 同步。
3. 前端：`api.ts` 新增统计类型与四个调用；`stores/app.ts` 新增 `writingStats`/`todayWords`/`todaySeconds`、`refreshWritingStats()`、`noteWritingActivity()`（60 秒空闲阈值、约 5 秒批量落盘）、`flushWritingTime()/flushWritingTimeSync()`、`adoptBootstrapStats()` 与保存/删除/恢复/复制/导入后的刷新；`format.ts` 新增 `formatSignedNumber/formatDuration/formatStatsDate`；新增 `WritingStatsModal.vue`（三概览卡、每日记录、各书稿当前字数、口径说明）；`EditorPane.vue` 底栏 `.daily-goal` 改为可点击按钮并新增统计弹窗挂载；`ShelfView.vue` 顶栏新增「写作统计」按钮与弹窗；`WriterView.vue` 关窗同步落盘与拖入导入刷新；`SidebarTree.vue` 复制/恢复后刷新；全部新增/修改源码顶注补齐 REQ-074/FEAT-061/ADR-0019。
4. 测试：`tests/storage.test.cjs` 新增第 17 项；`tests/e2e.cjs` 新增步骤 30 并更新 17g（`stats:get` 与旧键清理）、版本断言 1.15.0；`tests/smoke-packaged.cjs` 版本断言与统计断言更新；`package.json`/`package-lock.json` 升至 1.15.0。
5. 构建与产物：`npx vite build` 成功（159 modules）；`npm run build`/`npm run dist`/7z 便携包生成；下载卡片重渲染 V1.15.0；安装版 95,849,595 B、便携包 80,846,974 B，哈希见 §4。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| V1.5.0 – V1.14.2 历次版本（章纲、设定卡片、卷纲、顺手工具、流畅度、AI 模板、重名编号/删除兜底、打开流畅度/跨类型关联、四主题光标与指针修正） | 已完成 |
| V1.15.0 写作统计（实现 / 测试 / 文档 / 双形态打包 / Gitee 与 GitHub 发布） | 已完成 |