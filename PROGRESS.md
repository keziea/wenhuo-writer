# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-24 |
| 当前版本 | 文火 V1.16.0（`package.json`：`1.16.0`） |
| 当前阶段 | V1.16.0 按 ADR-0021 升级导出中心（REQ-075、REQ-061 / FEAT-062、FEAT-048）：四类导出对象（书稿正文 / 大纲（卷纲 + 章纲）/ 整个设定 / 全部内容 ZIP）、正文与大纲五格式（新增 Word DOCX），整个设定六格式（新增 JSON，可按类型勾选）与设定面板直达导出，全部内容统一格式打包 ZIP 并附说明；不改数据库 schema、书稿目录模板、Markdown/大纲/卡片 JSON 与 17 条快捷键；代码、测试、文档、双形态打包与 Gitee/GitHub 发布 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-075 | 75 | 75 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-074 写作统计于 V1.15.0 落地、V1.15.1 补齐即时字数联动；REQ-075 导出中心于 V1.16.0 落地；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-062 | 62 | 62 | 0 | 0 | V0.1 18、V0.2 7、V0.3 4、V0.4 7、V1.0 9、V1.2 3、V1.3 1、V1.4 1、V1.5 1、V1.6 1、V1.7 1、V1.8 1、V1.9 1、V1.10 1、V1.11 1、V1.12 1、V1.13 1、V1.14 1、V1.15 1、V1.16 1；全部「已完成」 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-063 起、新增需求从 REQ-076 起登记（须先立 ADR） |

## 2. 版本进度

| 版本 | 功能范围 | 状态 | 验证 |
|---|---|---|---|
| V0.1 – V1.10.0 | 书架、开新书、目录树、编辑器、自动保存、字数、状态不锁稿、回收站、快照、检索替换、辅助面板、多格式导出、备份/迁移、四主题、离线、安装向导；章纲、设定卡片与图谱、卷纲与局部库 v3、顺手工具、流畅度、AI 书稿模板包 | 已完成 | 构建 + 存储 + 端到端 + 冒烟 + 审计 + Gitee（详见 `CHANGELOG.md` / `CHANGELOG_ARCHIVE.md`） |
| V1.11.0 – V1.12.0 | FEAT-057/058：同名书稿自动编号 `002/003/004…`、外部删除容错、登记按 `book_info.id` 自愈重绑、`forgetBook` 无条件删除兜底、损坏占位卡、建书失败完整回滚、书架聚焦刷新 | 已完成 | 构建 + 存储 14/14→15/15 + 端到端步骤 23–27 + 冒烟 + 审计 + Gitee |
| V1.13.0 | FEAT-059：打开书稿只等状态与当前章、`books:aux` 后台加载、卡片/登记/封面指纹缓存、设定跨类型同名消歧与文中提及/反向提及跳转、跨类型「关联」选择器 | 已完成 | 构建 + 存储 16/16 + 端到端步骤 28 + 冒烟 + 审计 + Gitee/GitHub |
| V1.14.0 – V1.14.2 | FEAT-060：四主题 `--caret`/`--text-placeholder`、聚焦隐藏占位、`::selection`、浅色提亮；撤回大号自定义指针后改为四主题 16×24 标准比例高对比 `--cursor-text` 规避系统单色 I-beam 瞬时发白 | 已完成 | 构建 + 存储 16/16 + 端到端步骤 29 + 冒烟 + 审计 + Gitee/GitHub |
| V1.15.0 | FEAT-061：本机写作统计台账 `<userData>/writing-stats.json`；每日净写字数总字数对账（可正可负）、每日写作时长（60 秒空闲阈值、约 5 秒批量落盘、关窗同步落盘）、全部书稿当前总字数、各书稿字数列表、按日历史、`WritingStatsModal.vue` 与书架/底栏双入口、旧 `wenhuo:daily-words` 一次性迁移；`Wenhuo-Setup-1.15.0.exe` 与 `Wenhuo-1.15.0-Portable.7z` | 已完成 | 构建 + 存储 17/17 + 端到端步骤 30（锁屏环境临时副本 `ALL PASSED`，0 页面错误）+ 打包冒烟前 4 步 + 审计 + Gitee/GitHub |
| V1.15.1 | ADR-0020 即时字数联动：`wordCount.ts` 拆出 `countPlainWords`；`EditorPane.vue` ProseMirror `docChanged` 纯文本同帧计数并调用 `store.updateLiveWordCount`；`stores/app.ts` 新增 `adjustStatsForWordDelta`/`updateLiveWordCount` 乐观同步总字数/今日净写字数/每日记录/当前书稿行，`applyWritingStats` 合并 `liveWordDelta`，`flushSave` 保存返回不回退实时字数；`Wenhuo-Setup-1.15.1.exe` 与 `Wenhuo-1.15.1-Portable.7z` | 已完成 | 构建 + 存储 17/17 + 端到端全部阶段（步骤 30 新增 500ms 内四栏即时联动，0 页面错误）+ 打包冒烟 5/5 + 审计 + Gitee/GitHub |
| V1.16.0 | ADR-0021 导出中心：`library.cjs` 扩展四类导出对象（正文 / 大纲 / 整个设定 / 全部内容 ZIP）与 MD/TXT/EPUB/HTML/DOCX/JSON，`buildEpubBuffer` 共用、`buildDocxBuffer` 零新依赖 OOXML、`_buildSettingsExport`/`_buildAllExport`；`main.cjs`/`api.ts` 透传 `content/typeNames` 与过滤器；`ExportModal.vue` 重做四对象导出中心，`AuxPanel.vue`「导出」按钮经 `WriterView.vue` 直达整个设定；`Wenhuo-Setup-1.16.0.exe` 与 `Wenhuo-1.16.0-Portable.7z` | 已完成 | 构建 + 存储 18/18 + 端到端全部阶段（新增 20a–20d，0 页面错误）+ 打包冒烟 5/5 + 审计 + Gitee/GitHub |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.16.0 全部同步；`CHANGELOG.md` 与归档均 ≤300） |
| 索引 | `docs/INDEX.md` | 已完成（含 ADR-0021 行、V1.16.0 摘要与全部文档最新行数） |
| L0 | `00_项目宪法.md`（1.4）、`01_术语表.md`（2.1）、`ADR-0001` → `ADR-0021` | 已完成（新增 ADR-0021-导出中心与设定资料导出；00/01 结构未变） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（新增 REQ-075 / FEAT-062，扩展 REQ-061/FEAT-048；`12` 新增 V1.16.0 段） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（`20` §4.11 导出中心链路；`21` 导出目标文件格式说明；`22` 导出中心弹窗与设定面板导出入口；`23` 18 项测试、20a–20d、V1.16.0 产物与哈希） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（`30` 导出章节重写为四对象导出中心；`31` 快捷键与导出格式同步） |

## 4. 验证记录（V1.16.0）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，159 modules；`index 273.78 kB (gzip 86.64 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 141.31 kB (gzip 23.45 kB)，无 >500 kB 告警 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 18/18 通过（第 18 项：设定六格式、类型筛选/错误、全部内容 ZIP md/docx、无设定行为） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 全部阶段 `ALL PASSED`（0 页面错误，版本断言 1.16.0；新增 20a–20d：设定面板直达导出、类型筛选 JSON、全部内容 ZIP、正文 DOCX） | 命令行输出、`.e2e\06b-export-settings.png`、`.e2e\06-export-chapter.png` |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 成功，`release\win-unpacked` | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 成功，`Wenhuo-Setup-1.16.0.exe` 95,855,260 B（约 95.9 MB），SHA-256 `148343663530723ac1d543208252249cc10396678656255b21d82feba505b30a` | `release\Wenhuo-Setup-1.16.0.exe` |
| 绿色便携包 | `release\portable-stage-1.16.0\Wenhuo-1.16.0-Portable`，预建 `_tmp` 后 7z 最高压缩 | 成功，`Wenhuo-1.16.0-Portable.7z` 80,851,335 B（约 80.9 MB），顶层 `Wenhuo-1.16.0-Portable/`，24 个文件，SHA-256 `de15bd8e36d431a424a9ebea77f489a853d11c1f85498a77c0716375cc2a7884` | `release\Wenhuo-1.16.0-Portable.7z` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5/5 `ALL PASSED`（版本断言 1.16.0；启动、离线拦截、空书名开新书、自动保存且正文不入库与 `stats:get` 断言、Ctrl+K/剪贴板/AI 模板提示词 IPC） | 命令行输出 |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS` | 命令行输出 |
| 下载卡片与截图 | 重渲染 + E2E 截图复制 | V1.16.0 文案与导出中心截图 | `docs\assets\readme\download-setup.png`、`download-portable.png`、`export.png`、`export-settings.png` |
| Gitee 公开发布 | 公开仓库 + 发行版 `v1.16.0` | 发布后核对：双附件直链 HTTP 200、长度与 SHA-256 与本地一致 | `https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.16.0` |
| GitHub 公开镜像 | 公开仓库 `keziea/wenhuo-writer` + 发行版 `v1.16.0` | 发布后核对：`master` 与 tag `v1.16.0`、双附件 `state=uploaded` 且 `digest` 与本地一致 | `https://github.com/keziea/wenhuo-writer/releases/tag/v1.16.0` |

> 说明：历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.16.0.exe` 与 `Wenhuo-1.16.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-24，V1.16.0）

1. 设计与规范：新增 ADR-0021「导出中心与设定资料导出」；新增 REQ-075 / FEAT-062，扩展 REQ-061/FEAT-048；`12` 新增 V1.16.0 段；同步 10/11/12/20/21/22/23/30/31、README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES（新增 KI-027 与 DOC-CONFLICT-031）、docs/INDEX。
2. 后端与 API：`library.cjs` 新增设定分组/Markdown/HTML/EPUB/DOCX 辅助与 `_buildSettingsExport`/`_buildAllExport`，`buildExport` 扩展 `book/outline/settings/all` 与 `md/txt/epub/html/docx/json`；`buildEpubBuffer` 抽出共用，`buildDocxBuffer` 用既有 `adm-zip` 生成最小完整 OOXML；`main.cjs` `books:export` 透传 `content/typeNames`、按对象设置保存标题并扩展过滤器；`api.ts` 同步类型。
3. 前端：`ExportModal.vue` 重写为导出中心（四对象卡、范围/类型勾选、按对象动态格式、全部内容摘要、说明与校验）；`AuxPanel.vue` 新增「导出」按钮；`WriterView.vue` 新增 `exportInitialContent` 与 `openExport('settings')` 接入设定直达；下载卡片与 README 导出截图更新。
4. 测试与发布：`tests/storage.test.cjs` 新增第 18 项；`tests/e2e.cjs` 新增 20a–20d 并改版本断言 1.16.0；`tests/smoke-packaged.cjs` 版本断言 1.16.0；`package.json`/`package-lock.json` 升 1.16.0；安装版与便携包体积/哈希见 §4；Gitee 与 GitHub 双发布。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| V1.5.0 – V1.15.1 历次版本（章纲、设定卡片、卷纲、顺手工具、流畅度、AI 模板、重名编号/删除兜底、打开流畅度/跨类型关联、四主题光标与指针修正、写作统计与即时字数联动） | 已完成 |
| V1.16.0 导出中心（实现 / 测试 / 文档 / 双形态打包 / Gitee 与 GitHub 发布） | 已完成 |