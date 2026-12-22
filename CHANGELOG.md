# CHANGELOG.md

本文件记录所有对文火项目有影响的变更。格式参考 Keep a Changelog；版本号遵循语义化版本。

## [1.15.1] — 2026-12-22

修复 V1.15.0 字数变化不跟手（REQ-038、REQ-074 / FEAT-018、FEAT-061 / ADR-0020）：敲字、删字、粘贴后本章/本卷/全书/今日净写字数与统计弹窗总字数/今日净写字数当帧同步变化，不再等 80ms 序列化与 700ms 自动保存刷新；不改数据库 schema、书稿目录模板、Markdown/大纲格式、卡片 JSON、17 条快捷键与离线零 AI 约束。

- **纯文本同帧计数**：`wordCount.ts` 拆出 `countPlainWords`，`EditorPane.vue` 在 ProseMirror `docChanged` 时直接对 `doc.textBetween(...)` 计数并调用 `store.updateLiveWordCount`，`pendingDocWordCount` 供 80ms 后 `commitPendingDoc` 复用，不额外序列化 Markdown；源码/章纲/卷纲继续即时更新。
- **乐观统计与防回退**：`stores/app.ts` 新增 `adjustStatsForWordDelta`/`updateLiveWordCount`，按当前章字数差量同步 `writingStats` 的 `totalWords`/`todayWords`/当日 `daily` 行/当前书稿 `books` 行；`applyWritingStats` 合并未保存的 `liveWordDelta` 防保存刷新闪回；`flushSave` 仅在提交后未再输入时回填 `res.wordCount`，落盘期间继续输入不被旧值覆盖；`WritingStatsModal.vue` 因直接读取 store 而即时响应。
- **验证与产物**：`npx vite build` 成功（159 modules，`index 265.66 kB / gzip 84.31 kB`、CSS 140.53 kB / gzip 23.37 kB）；存储层 17/17；端到端全部阶段 `ALL PASSED`（步骤 30 新增 500ms 内底栏四栏同增、退格 4 次即时减 4、落盘后与 `stats:get` 一致断言，0 页面错误）；打包冒烟与产物待补。

## [1.15.0] — 2026-12-22

新增写作统计（REQ-074 / FEAT-061 / ADR-0019）：按天记录每天净写了多少字、每天写了多长时间，并显示全部书稿当前总字数与按日历史。删除如实扣减、增加如实回升；只存本机独立台账，不改任何数据库 schema、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键，不新增 AI 或联网能力。

### 新增

- **写作统计台账（`electron/services/stats.cjs`）**：`WritingStatsStore` 维护本机 `<userData>/writing-stats.json`（`{version:1, knownTotal:number|null, daily:{"YYYY-MM-DD":{words,seconds}}}`），复用 `atomicWriteFile` 原子写盘；清洗非法字段、最多保留 3660 天；JSON 损坏自动重建并 `console.warn`，写盘失败只告警不阻断写作；提供 `reconcileTotal`/`addWords`/`addSeconds`/`seedDayIfEmpty`/`getDay`/`getDailyList`/`localDateKey`。
- **总字数汇总口径**：`bookStore.cjs` 新增 `getActiveWordTotal()`（`chapters JOIN volumes WHERE c.deleted_at IS NULL AND v.deleted_at IS NULL` 的 `word_count` 合计）与 `getStatsSummary()`；`library.cjs` 新增 `getWritingStats()`（遍历 `book_registry` 的可用书稿，当前缓存书稿读内存，其余书稿按 `.meta/book.sqlite` 文件指纹复用 `_statsSummaryCache`，未命中临时打开后立即关闭；调用 `reconcileTotal` 把当前总字数与 `knownTotal` 的差值计入当日 `daily[today].words`，可正可负，首次只建立基线不计今日新增）、`addWritingSeconds()`（单次上限 6 小时、每日上限 86400、忽略非法值）、`seedLegacyWritingWords()`（仅今日为空时补一次）。
- **时长采集与落盘**：`stores/app.ts` 的 `noteWritingActivity()` 由正文/源码/章纲/卷纲输入队列触发；相邻输入 ≤60 秒累计前一段、>60 秒视为空闲重新起算；约 5 秒批量落盘、≥10 秒在 1 秒内落盘；切书/返回书架/打开统计弹窗前冲刷，关窗 `onBeforeUnload` 调 `flushWritingTimeSync()`（同步 IPC `stats:addSecondsSync`）。
- **IPC 与启动**：`app:bootstrap` 增加 `stats`（读取失败置 `null` 并 warn）；新增 `stats:get`、`stats:addSeconds`、`stats:seedLegacyWords` 与 `ipcMain.on('stats:addSecondsSync')`；`preload.cjs`、`env.d.ts`、`api.ts` 同步。启动时若旧 `localStorage` 键 `wenhuo:daily-words` 为今日且台账今日为空，则一次性迁入并删除旧键，之后不再以旧键为事实源。
- **统计刷新**：保存正文、删章/删卷、移入回收站、回收站恢复、彻底删除、删除书稿、外部删夹、复制卷/章、拖入导入、快照回滚后均调用 `refreshWritingStats()`（递增序号丢弃过期返回）。
- **统计弹窗与双入口（`WritingStatsModal.vue`）**：三张概览卡——全部书稿当前总字数（`stats-total`）、今日净写字数（`stats-today-words`，带正负号、负值 `--danger`）、今日写作时长（`stats-today-seconds`，`formatDuration`）；每日记录表（`stats-daily-list`，今日高亮，显示日期、净写字数、时长）；各书稿当前字数列表（`stats-books-list`）；底部口径说明与刷新/关闭按钮。书架顶栏「写作统计」按钮（`open-writing-stats-shelf`）与写作页底栏 `.daily-goal` 按钮（`open-writing-stats`）均可打开；`EditorPane.vue` 底栏显示「今日 +N / 目标」或「今日 -N / 目标」（`formatSignedNumber`，负值标红，`dailyGoal=0` 时只显示今日净写字数）。`src/utils/format.ts` 新增 `formatSignedNumber`/`formatDuration`/`formatStatsDate`。

### 兼容与边界

- 不改全局库 `schema_version=1`、局部库 `BOOK_SCHEMA_VERSION=3`、书稿目录模板、Markdown/大纲格式、卡片 JSON 字段与默认 17 条快捷键；不引入 `fs.watch` 常驻监听、不新增 AI 或联网能力。
- 统计只属本机：不进入书稿文件夹、任何 sqlite、单书备份 ZIP、自动备份 ZIP、快照、完整数据迁移包或导出包；不按书稿分日、不做周/月图表与报表导出、不提供手工补录或修改历史统计（KI-026）。

### 验证

- 存储层测试 17/17（新增第 17 项：基线、增字、删字、删章与恢复、`forgetBook` 删书扣减、外部删夹、时长累加与上限/非法值、重建 `Library` 后持久化、`seedDayIfEmpty` 只补一次、损坏 JSON 重建）；端到端全部阶段（因本机 Windows 锁屏导致系统剪贴板不可用，使用仅跳过系统剪贴板断言的临时副本运行）`ALL PASSED`（新增步骤 30 写作统计，并更新 17g，0 页面错误）；`npx vite build` 成功（159 modules，`index 264.87 kB / gzip 84.06 kB`、CSS 140.53 kB / gzip 23.37 kB，无 >500 kB 告警）。
- 打包：`npm run build` 生成免安装目录版（24 文件，312,452,699 B）；`Wenhuo-Setup-1.15.0.exe`（95,849,595 B，SHA-256 `86b03a3faec6a51550ae7ebd4ebeabc2909f77d51816763e8a0e0b66abda8b88`）；`Wenhuo-1.15.0-Portable.7z`（80,846,974 B，顶层 `Wenhuo-1.15.0-Portable/`，24 文件，SHA-256 `accefbb7c5fdf32ec3c2ade75f52ea26cc44565d06c22d5564fef6ee1f392f5b`）。打包产物冒烟前 4 步通过（含打包版 `stats:get` 的 `todayWords/totalWords > 0` 与旧键清理断言），第 5 步系统剪贴板读写受本机锁屏限制未通过（与功能无关）；`npm run check:repo` 输出 `PASS`。
- 下载卡片重渲染为 V1.15.0；安装版与便携版发布到 Gitee 发行版 `v1.15.0` 并同步 GitHub 公开镜像。

## [1.14.2] — 2026-12-22

修复写作区鼠标文本指针移入时先发白透明、过一会儿才变黑且暗色主题偏暗的问题。经排查为 Windows + Chromium 已知缺陷：系统文本 I-beam 走单色光标蒙版，在 GPU Multiplane Overlay 合成下蒙版被错误合成，窗口 CSS 无法控制系统光标颜色与切换时机（ADR-0018）。V1.14.2 改为四主题 16×24 标准比例小号高对比文本指针（`--cursor-text`）：3.2px 反差细边 + 1.4px 芯线，热点 `8 12`，`, text` 兜底；暗色主题亮暖芯/深边、浅色主题深墨芯/浅边，进入写作区即显示主题对应高对比颜色，不再先白后黑。保留 `--caret`、`--text-placeholder`、聚焦隐藏占位、`::selection` 与浅色提亮；不改 schema、书稿目录模板、文件格式与 17 条快捷键，不新增联网、AI 或 JS 光标层。

### 修复与验证

- **四主题 `--cursor-text`**：`ember` `#fff1d6`/`#0a0705`、`ink` `#f3f0e8`/`#07090b`、`parchment` `#1f140c`/`#fffaf0`、`mist` `#101820`/`#ffffff`；`src/style.css` 全局文本输入与 `EditorPane.vue` 纸页/ProseMirror/章节名/源码/章纲/卷纲统一 `cursor: var(--cursor-text, text)`；顶注补 ADR-0018。
- **规范与测试**：新增 ADR-0018 并在 ADR-0017 追加修订说明；修正 REQ-073 / FEAT-060 验收口径；步骤 29 改为断言各主题指针为 16×24 SVG、热点 `8 12, text` 并校验该主题深浅配色；`tests/e2e.cjs`、`tests/smoke-packaged.cjs` 版本断言改 1.14.2；`package.json`/`package-lock.json` 升至 1.14.2。
- **验证**：`npx vite build` 成功（156 modules，CSS 136.29 kB / gzip 22.69 kB）；存储层 16/16；端到端全部阶段 `ALL PASSED`（步骤 29 四主题×四种写作模式与章节名通过、0 页面错误）；打包冒烟 5 步通过；`npm run check:repo` `PASS`。
- **产物与发布**：`Wenhuo-Setup-1.14.2.exe`（95,843,255 B，SHA-256 `e81f3663a8b6dd522636bfa60619bfe4dd07b1561cbae4dfd90aaaf51944620c`）与 `Wenhuo-1.14.2-Portable.7z`（80,840,756 B，SHA-256 `5631907e0e391aac4ebcb4a8a6ce4b61627293436632a10f37dd5de4c4ce6ce1`）发布到 Gitee 发行版 `v1.14.2`（上传前清理最早 `v1.10.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`；最旧 `1.4.2` 变更条目迁入 `CHANGELOG_ARCHIVE.md` 保持本文件 ≤ 300 行。

## [1.14.1] — 2026-12-22

撤回自定义 SVG 鼠标指针并恢复系统标准文本指针。按 ADR-0017 修正 ADR-0016 的指针部分；保留 V1.14.0 高对比文本光标、占位与选区改进；不改数据库 schema（全局库 v1、局部库 v3 不变）、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键，不新增联网、AI 或 JS 光标层。

### 修复

- **自定义鼠标指针观感差**：作者反馈 V1.14.0 新加的 22×30 双描边 SVG 指针「又大又丑」「从头到尾不消失」，要求恢复系统自带样式。已从 `src/style.css` 删除四主题 `--cursor-writer` 四段 data URI SVG，并把 `src/style.css`、`EditorPane.vue` 中全部 `cursor: var(--cursor-writer, text)` 改回 `cursor: text`；写作纸页、轻预览、源码、章纲、卷纲、章节名与全部文本输入恢复系统标准 I-beam，按钮仍为手型。
- **保留有效改进**：四主题 `--caret`（ember `#ffd98a` 13.9、ink `#ffe0a6` 14.6、parchment `#7a2a0e` 9.2、mist `#1b405a` 9.0）、`--text-placeholder`、聚焦隐藏 input/textarea 与空章占位、`::selection` 文字色 `--text-strong`、浅色 `--text-faint`/`--text-muted` 提亮全部保持不变。
- **规范、注释与测试**：新增 ADR-0017 并在 ADR-0016 追加修订说明；修正 REQ-073 / FEAT-060 验收口径；`style.css`、`EditorPane.vue`、`WriterView.vue`、`ShelfView.vue`、`CommandPalette.vue`、`AiTemplateModal.vue`、`tests/e2e.cjs`、`tests/smoke-packaged.cjs` 顶注补 ADR-0017；步骤 29 鼠标指针断言改为计算样式严格等于 `text`，文本光标对比度与占位断言不变；版本断言改 1.14.1。
- **文档与下载卡片**：同步 00/01/10/11/12/20/22/23/30/31、README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX；重渲染 V1.14.1 下载卡片；最旧的 `1.4.1` 变更条目迁入 `CHANGELOG_ARCHIVE.md` 以保持本文件 ≤ 300 行。

### 验证

- `npx vite build` 成功（156 modules，`index 255.99 kB / gzip 81.09 kB`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 134.88 kB / gzip 22.40 kB）；存储层 16/16；端到端全部阶段 `ALL PASSED`（步骤 29 四主题×轻预览/源码/章纲/卷纲与章节名：文本光标对比度 `ember:13.9 / ink:14.6 / parchment:9.2 / mist:9.0`、鼠标指针为 `text`、占位对比度 ≥ 4.5 与聚焦隐藏均通过，0 页面错误）；打包冒烟 5 步 `ALL PASSED`（版本断言 1.14.1）与 `npm run check:repo` `PASS`。
- **版本与产物**：`package.json` / `package-lock.json` 升至 `1.14.1`；`Wenhuo-Setup-1.14.1.exe`（95,843,164 B，SHA-256 `daa2d914532339672fe676ebd2f55bff2e02e77a00edf5ca2853aa7c1073a733`）与 `Wenhuo-1.14.1-Portable.7z`（80,840,002 B，SHA-256 `539bcf9394378c1f0e4e94404989e1847daf1a0f0d0e41d24b9c960fa5a79e57`）发布到 Gitee 发行版 `v1.14.1`（上传前清理最早 `v1.9.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`。

## [1.14.0] — 2026-12-22

四主题写作区光标可见性与界面细节打磨。按 ADR-0016 实施；不改数据库 schema（全局库 v1、局部库 v3 不变）、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键，不新增联网、AI 或 JS 光标层。

### 新增

- **四主题高对比文本光标与自定义 SVG 文本指针**：`src/style.css` 四主题新增 `--caret`（ember `#ffd98a` 13.9、ink `#ffe0a6` 14.6、parchment `#7a2a0e` 9.2、mist `#1b405a` 9.0，对编辑区底色对比度均 ≥ 7）与 `--cursor-writer`（22×30 双描边 I-beam data URI，热点 `11 15`，深/浅外描边 + 主题高对比内芯，`, text` 兜底）；全局 `input, textarea`、`EditorPane.vue` `.editor-paper`/`.ProseMirror`/`.source-input`/`.outline-input`/`.chapter-title-input` 显式使用 `var(--caret)` 与 `var(--cursor-writer)`，按钮仍为手型。
- **占位、选区与弱提示对比度**：新增 `--text-placeholder`（ember `#a8957c`、ink `#9d9b92`、parchment `#7a624c`、mist `#586570`，四主题 ≥ 4.5）；输入框与 ProseMirror 空章占位聚焦时隐藏、失焦恢复，避免占位首字遮挡行首光标；`::selection` 增 `color: var(--text-strong)`；提亮浅色主题 `--text-faint`/`--text-muted`；`WriterView.vue`/`ShelfView.vue`/`CommandPalette.vue`/`AiTemplateModal.vue` 占位统一改新令牌。
- **规范与文档**：新增 ADR-0016、REQ-073、FEAT-060 与 KI-025；`01` 升 2.0 新增 TERM-50；同步 00/10/11/12/20/22/23/30/31、README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX，重渲染 V1.14.0 下载卡片。

### 验证

- 存储层 16/16；端到端全部阶段 `ALL PASSED`（新增步骤 29：四主题 × 轻预览/源码/章纲/卷纲与章节名，光标对比度、自定义指针、空章占位聚焦隐藏与占位对比度均通过，0 页面错误）；`npx vite build` 成功（156 modules，`index 255.99 kB / gzip 81.09 kB`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 136.53 kB / gzip 22.71 kB）；打包冒烟 5 步 `ALL PASSED`（版本断言 1.14.0）与 `npm run check:repo` `PASS`。
- **版本与产物**：`package.json` / `package-lock.json` 升至 `1.14.0`；`Wenhuo-Setup-1.14.0.exe`（95,843,517 B，SHA-256 `2e3abd13d40a1aef606f8c2cf69356585221a110bad536d6712fb42d2f0e2bb6`）与 `Wenhuo-1.14.0-Portable.7z`（78,804,991 B，SHA-256 `190e425c998f1d9b488291e1144dc5ffdef63012c1a814dc1a05876be9f0462e`）发布到 Gitee 发行版 `v1.14.0`（上传前清理最早 `v1.8.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`（直链与 API digest 复核 SHA-256 一致）。

## [1.13.0] — 2026-12-22

打开书稿流畅度升级与设定卡片跨类型关联跳转。按 ADR-0015 实施；不改数据库 schema、书稿目录模板、卡片 JSON 字段与快捷键，不新增任何联网或 AI 能力。

### 新增与优化

- **打开书稿分层加载与缓存**：`stores/app.ts` `openBookById` 只等 `books:open` 与当前章即切写作页，设定/类型/灵感经新增 `books:aux` IPC 后台单次加载（`auxLoading`/`auxLoadError`/`ensureAuxLoaded` 与序号防串书）；`library.cjs` 新增 `_cardsCache`（文件 `mtime/size/ctime` 指纹）、`_verifyCache`（`.meta/book.sqlite` 指纹）、`loadBookAux`，`listCardTypes` 复用缓存，`openBook`/`reconcileRegistry` 各自单次落盘；`bookStore.cjs` 新增 `getInfoId` 轻量查编号与封面 `_coverCache`；`AuxPanel.vue` 增载入态/失败重试与 `.setting-card` `content-visibility:auto`。
- **设定跨类型关联与跳转**：重写 `cardRelations.ts` 同名消歧（字段名类型线索 > 同类型 > 非未分类 > 字段完整度 > 更新更晚 > 编号，括号 `名称（类型）` 参与），`relationTargetsForField`/`buildCardRelations` 同口径；新增 `buildCardFieldLinks`/`findMentionTargets`/`findMentioningCards`；`CardDetailModal.vue` 增「文中提及」与反向提及跳转；`CardEditorModal.vue` 每字段新增可跨类型搜索的「关联」选择器，同名自动写 `标题（类型）`；`Icon.vue` 增 `link`；`AuxPanel.vue` 补载入态与重试。
- **规范与文档**：新增 ADR-0015、REQ-072、FEAT-059、KI-024、DOC-CONFLICT-025；`01` 升 1.9 新增 TERM-48/49；同步 10/11/12/20/22/23/30、README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX，重渲染 V1.13.0 下载卡片。

### 验证

- 存储层 16/16（新增第 16 项）、端到端全部阶段 `ALL PASSED`（新增步骤 28，0 页面错误）、`npx vite build` 成功（156 modules，`index 255.99 kB / gzip 81.09 kB`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 133.60 kB）、打包冒烟 5 步（版本断言 1.13.0）与 `npm run check:repo` `PASS`；`package.json` 升至 `1.13.0`，`Wenhuo-Setup-1.13.0.exe`（95,842,987 B）与 `Wenhuo-1.13.0-Portable.7z`（78,802,499 B）发布至 Gitee 发行版 `v1.13.0`（上传前清理 `v1.7.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`（附件 digest 与本地 SHA-256 一致）。

## [1.12.0] — 2026-12-21

书稿登记编号失配自愈、删除无条件兜底与建书链路全面加固。按 ADR-0014 实施；不改数据库 schema（全局库 v1、局部库 v3 不变）、书稿文件格式与快捷键，不新增任何联网或 AI 能力。

### 新增

- **登记编号失配自愈**：`library.cjs` 新增 `readBookInfoIdFromFolder`、`pathKey`、`reconcileRegistry`（`pruneStaleRegistry` 为别名）：入口逐行校验 `book_registry`，失效清理、按内部 `book_info.id` 重绑失配登记并同步 `lastOpenedBookId`、元数据损坏返回 `broken:true` 占位卡、清理孤儿 `lastOpenedBookId`；`listBooks`/`createBook`/`importBookFolder`/`importAllData`/`importAiTemplate`/`exportAllData`/`runAutoBackup` 均接入；`getBook` 发现失配时改绑并抛 `BOOK_ID_REKEYED`。
- **`forgetBook` 与删除兜底**：`library.cjs` 新增 `forgetBook(bookId, folderPath)` 按编号与路径清理全部登记/缓存/「上次打开」（登记不存在不抛错），`unregisterBook` 改调它，`_register` 同路径替换旧编号；`main.cjs` `confirmDeleteBook` 先自愈再删，幽灵卡直接成功，缺失文件夹确认「移除失效书稿记录」后清理，回收站不可用弹「永久删除」二次确认后 `fs.rmSync`；前端 `api.ts`/`ShelfView.vue`/`BookCard.vue`/`BookRow.vue`/`style.css` 增 `broken` 占位徽章、聚焦 250ms 防抖刷新、删除失败先刷新与区分提示。
- **新建书稿链路加固**：`sanitizeFileName` 规避 Windows 保留设备名（`CON/PRN/AUX/NUL/COM1-9/LPT1-9` 追加 `_`）；`createBook` 前置自愈、父目录为文件与建夹失败中文报错、从 `BookStore.create` 到 `openBook` 全程失败回滚（关缓存/删登记/清上次打开/删本次新建目录）；`importBookFolder`/`importAiTemplate` 统一 `_register`。
- **规范与文档**：新增 ADR-0014、REQ-071、FEAT-058，扩写 REQ-013；`01` 升 1.8 新增 TERM-46/47；`21` 升 1.10 同步命名与删除语义；同步 10/11/12/20/22/23/30/31、README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 并重渲染下载卡片。

### 修复

- **外部删除书稿文件夹后仍删不掉 / 同目录建不了新书**：修复 V1.11.0 残留问题——根因为登记 `book_id` 与内部 `book_info.id` 失配、孤儿 `lastOpenedBookId` 与同路径旧登记 UNIQUE 冲突；现删除先自愈重绑再按编号+路径无条件清理，建书先自愈并用替换式登记、失败完整回滚，原目录可正常同名开新书（有残留时自动编号 `002`/`003`…）。

### 验证

- 存储层 15/15（新增第 15 项）、端到端全部阶段 `ALL PASSED`（新增步骤 26–27，0 页面错误）、`npx vite build` 成功（156 modules，`index 248.07 kB`、CSS 130.25 kB）、打包冒烟 5 步与 `npm run check:repo` 通过；`package.json` 升至 `1.12.0`，安装版 `Wenhuo-Setup-1.12.0.exe` 95,839,438 B、绿色包 `Wenhuo-1.12.0-Portable.7z` 78,799,561 B 发布至 Gitee 发行版 `v1.12.0`（上传前清理 `v1.6.0` 旧附件）。

## [1.11.0] — 2026-12-21

书稿重名自动编号与外部删除容错。按 ADR-0013 实施；不改数据库 schema（全局库 v1、局部库 v3 不变）、书稿文件格式与快捷键，不新增任何联网或 AI 能力。

### 新增

- **同名书稿自动编号**：`library.cjs` 新增 `duplicateOrdinalSuffix(n)`（`002`、`003`、`004`… 序号，超过 999 自然扩展为四位），`uniqueFolderPath` 与 `exportAllData` 的重名目录从旧版 ` (2)`、` (3)` 改为在原名称末尾追加三位序号；同一目录第一本保持原名，第二本起依次为 `原名002`、`原名003`、`原名004`… 持续递增；空书名依次为 `未命名书稿`、`未命名书稿002`、`未命名书稿003`…；开新书、AI 书稿模板导入（ZIP/文件夹/单文件文本包）与完整数据导入导出统一适用；历史遗留的 ` (2)` 旧目录保留原名不改动。
- **外部删除容错与失效登记自愈**：`library.cjs` 新增 `getRegistryEntry`、`_isBookRegistrationUsable`（判定 `书稿文件夹/.meta/book.sqlite` 存在）、`pruneStaleRegistry`（关闭内存缓存、删除失效 `book_registry` 行、清空 `lastOpenedBookId`，只写全局库不碰磁盘其他文件）；`listBooks`、`createBook`、`importAiTemplate`、`importAllData` 入口先调用自愈清理；`getBook` 在书稿文件夹缺失时抛出带 `err.code='BOOK_FOLDER_MISSING'` 的错误。
- **删除失效书稿记录**：`main.cjs` 的 `confirmDeleteBook` 改为先查 `library.getRegistryEntry`：书稿文件夹已不存在时弹出标题为「移除失效书稿记录」的确认框（按钮 取消 / 从书架移除），取消返回 `{deleted:false}`，确认后调用 `unregisterBook` 返回 `{deleted:true, missing:true}`；文件夹存在但缺少 `.meta/book.sqlite` 时仍可整夹 `shell.trashItem` 移入系统回收站并返回 `{incomplete:true}`；`trashItem` 报错但目录已消失时按失效记录处理。`books:list`、`books:delete` 等 IPC 名称不变。
- **前端反馈与刷新**：`ShelfView.vue` 删除成功提示区分「书稿文件夹已不存在，已从书架移除记录」与「书稿文件夹已移入系统回收站」；`api.ts` 的 `deleteBook` 返回类型新增 `missing?`、`incomplete?`；`stores/app.ts` 的 `openBookById` 打开失败后自动 `refreshBooks()`；`BookCard.vue` 增补 `data-book-id` 便于定位卡片。
- **规范与文档**：新增 `docs/L0_宪法/adr/ADR-0013-书稿重名编号与外部删除容错.md`；新增 REQ-070 / FEAT-057 并同步修订 REQ-013 验收标准；`21_数据结构与文件规范.md` 升 1.9，修正书稿文件夹命名规则（消除文档写 `-2/-3` 与代码写 ` (2)` 的长期冲突）与失效登记删除语义；同步 00/01/10/11/12/20/22/23/30/31、README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX，重渲染 V1.11.0 下载卡片。

### 修复

- **外部删除书稿文件夹后软件内无法删除、无法在原目录同名新建**：软件打开期间从资源管理器外部删除/移走某本书稿文件夹后，书架右键「删除」不再因 `getBook` 报「书稿文件夹不存在」而失败；确认「移除失效书稿记录」即从书架移除并自愈清理登记，之后在原目录用同名开新书可直接复用原文件夹名，不再出现残留失效登记导致新书无法登记或重复/幽灵条目的问题。

### 验证

- `node --test tests/storage.test.cjs` 14/14 通过（新增第 14 项：同名书稿 `原名/002/003/004` 编号、空书名 `未命名书稿/002/003` 编号、AI 模板导入接续 `重名测试005` 编号、外部删除后失效登记清理/缓存关闭/`lastOpenedBookId` 清空/同目录同名复用原路径且登记仅 1 条、仅删 `book.sqlite` 判失效）；`node tests/e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误；版本断言 1.11.0；新增步骤 23 重名自动编号 `重名自动编号验证`/`002`/`003` 且无 ` (2)`、步骤 24 外部删除后删除弹出「移除失效书稿记录」并提示「书稿文件夹已不存在，已从书架移除记录」且卡片消失、步骤 25 原目录同名重建复用原名且无重复登记）；`npx vite build` 成功（156 modules，`index 247.03 kB / gzip 78.34 kB`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 130.19 kB，无 >500 kB 告警）；`node tests/smoke-packaged.cjs` 5 步 `ALL PASSED`（版本断言 1.11.0）。
- **版本与产物**：`package.json` / `package-lock.json` 升至 `1.11.0`；`release\win-unpacked` 312,396,964 B（约 297.9 MB）；`Wenhuo-Setup-1.11.0.exe` 95,837,535 B（SHA-256 `4357c17be0ea21c374ce7fe275203673d8d04a128ce592a75458a0b146b8284a`）；`Wenhuo-1.11.0-Portable.7z` 78,797,497 B（顶层 `Wenhuo-1.11.0-Portable/`，24 个文件，SHA-256 `cf7b832015f6eec3e09e2efe550a1ac04bc01ff508bb019ad2a36dd27a3d7fa9`）；重渲染 V1.11.0 下载卡片；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.11.0` 双附件上传。

## [1.10.0] — 2026-12-17

AI 书稿模板包：导出完整模板交给任意 AI 写整本书，再把 AI 写好的工程导回文火直接阅读与续写。按 ADR-0012 实施；不改数据库 schema、书稿文件格式与快捷键，不新增任何模型或网络依赖；同步把宪法 CONST-002 表述修订为「完全离线、零内置 AI」（AI 字样仅用于交接外部 AI 的本地纯文本模板）。

### 新增

- **模板工程**：新增 `electron/templates/ai-book/` 9 个 UTF-8 纯文本文件——`先读我-给AI的完整说明.md`（逐文件格式、命名规则、正文 Markdown 规则、卷纲/章纲模板、设定类型与固定模板示例、自检清单、作者导入步骤）、`给AI的一句话提示词.txt`、`wenhuo-book.json`（1 卷 1 章骨架）、`示例-单文件输出格式.txt`、空正文 `01_正文/第01卷/第0001章.md`、`05_章纲/第01卷/_卷纲.md` 与 `第0001章.md`、`02_设定资料/_types.json`（默认四类型）、`02_设定资料/卡片清单.md`（仅注释示例）。
- **模板解析服务**：新增 `electron/services/aiTemplate.cjs`：`assertSafeRelPath`（拒绝盘符/绝对路径/空段/`.`/`..`/超过 16 层）、`listTemplateEntries`、`readAiTemplatePrompt`、`normalizeManifest`（校验 `kind=wenhuo-ai-book-template`、`schemaVersion=1`、卷目录 `^第\d{2,3}卷$`、正文 `01_正文/<卷>/第NNNN章.md`、章文件 `^第\d{4,5}章\.md$`、上限 200 卷/5000 章/500 灵感）、`parseBundle`（解析 `===WENHUO-FILE: 相对路径===` 与 `===WENHUO-END===` 单文件文本包，兼容 Markdown 代码围栏，拒绝重复/越界路径，忽略 `.meta` 与 `.sqlite`）、`writeBundleFiles`、`locateProjectRoot`（向下最多 4 层定位清单）、`isEmptyCardMarkdown`。
- **建书稿与导出导入**：`bookStore.createFromProject` 按清单一次性生成真实书稿文件夹、卷章、章纲/卷纲独立 `.md`、局部库 v3 与索引；`library.exportAiTemplate` 用 adm-zip 原子打包 `文火AI书稿模板/` ZIP；`library.importAiTemplate` 支持 ZIP（`extractZipSafely`）、文件夹（`locateProjectRoot`）与单文件文本包三种来源，读取正文/卷纲/章纲/`_types.json`/`卡片清单.md`（复用 `parseCardTemplate`），写入类型/卡片/灵感并登记书架，任一步失败关闭缓存、删除半成品目录、撤销登记并清理临时目录，返回 `{bookId,title,folderPath,volumeCount,chapterCount,cardCount,inspirationCount,warnings,skippedFiles}`。
- **本地 IPC 与前端**：`electron/main.cjs` 新增 `aiTemplate:prompt/export/importFile/importFolder/importPaste` 5 个本地纯文本 IPC（导出默认文件名 `文火AI书稿模板-<时间戳>.zip`）；`src/api.ts` 新增类型与方法；`ShelfView.vue` 顶栏新增「AI 书稿模板」入口与弹窗键盘守卫；新增 `src/components/AiTemplateModal.vue` 宽弹窗：三步流程条（导出模板 → 交给任意 AI 创作 → 导回文火打开）、导出 ZIP 与复制提示词、文件/文件夹/粘贴三页签导入、错误与成功统计（卷/章/卡片/灵感/路径/警告/忽略文件）及「打开《书名》」按钮。
- **规范与文档**：新增 `docs/L0_宪法/adr/ADR-0012-AI书稿模板包与导入.md`；`00_项目宪法.md` 升 1.2（CONST-002 改为「完全离线、零内置 AI」并明确 AI 模板包边界）；`01_术语表.md` 升 1.7 新增 TERM-44「AI 书稿模板包」、TERM-45「单文件文本包」，并修复旧表中 3 处字面 `\n`；新增 REQ-069 / FEAT-056；同步 10/11/12/20/21/22/23/30/31、README、PROGRESS、AGENTS、KNOWN_ISSUES、docs/INDEX。

### 验证

- `node --test tests/storage.test.cjs` 13/13 通过（新增第 13 项：模板 ZIP 9 文件与顶层目录、原样导入、单文件文本包正文/卷纲/章纲/类型/卡片/灵感落盘并忽略 `.meta`/`.sqlite`、嵌套文件夹工程根定位、非法 `kind` 与缺文件标记报错回滚、书架无残留）；`node tests/e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误，新增步骤 22：导出模板 ZIP、复制提示词后剪贴板校验、粘贴含代码围栏文本包导入、正文与局部库落盘、点「打开《书名》」进入写作页正文可见）；`npm run build:renderer` 成功（156 modules，`index 246.84 kB / gzip 78.28 kB`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 130.19 kB，无 >500 kB 告警）；`node tests/smoke-packaged.cjs` 5 步 `ALL PASSED`（版本断言 1.10.0，新增 `aiTemplate:prompt` 断言）。
- **版本与产物**：`package.json` / `package-lock.json` 升至 `1.10.0`；`release\win-unpacked` 312,392,944 B；`Wenhuo-Setup-1.10.0.exe` 95,836,521 B（SHA-256 `9c37157e3da0ff7b151c635ca9f98e2a740dbbf0ac3f0f974b6c26d1c4b0ee7d`）；`Wenhuo-1.10.0-Portable.7z` 78,795,537 B（顶层 `Wenhuo-1.10.0-Portable/`，24 个文件，SHA-256 `a3ec102439d6efad5e7a00a5def6e89bfd202bb5020b5684d7a27c15473f98b0`）；重渲染 V1.10.0 下载卡片；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.10.0` 双附件上传并匿名直链 HTTP 200、仓库 `private=false`。

## [1.9.0] — 2026-12-17

流畅度与写作手感升级。按 ADR-0011 在不改动数据库 schema、书稿目录与文件格式的前提下，减轻输入链路负担、拆分构建长缓存包、新增今日写作目标，并修复章纲视图两处逻辑瑕疵。

### 性能与流畅度

- **停止每键回写章节索引**：`stores/app.ts` 的 `queueSave` 不再每敲一键调用 `updateChapterInBook({ wordCount })`，`queueOutlineSave` / `queueVolumeOutlineSave` 也不再每键改章节/卷索引；700ms 落盘成功后统一回填字数与已写标记，输入期间目录树不再因索引变化整棵重绘。新增 `liveWordDelta = currentWordCount − currentChapter.wordCount`，`currentVolumeWords` / `bookWords` 用差量补偿，底栏本章/本卷/全书字数仍即时准确。
- **编辑器序列化节流**：`EditorPane.vue` 的 ProseMirror `dispatchTransaction` 改为记录最新 `pendingDoc`，以 80ms 节流调用 `commitPendingDoc` 序列化并 `queueSave(md, countWords(md))`；`editorBridge` 新增 `flushPendingEdit`，在 `destroyEditor`、切章/切视图 `flushSave`、`WriterView` 关窗前同步冲刷，确保不丢最后几十毫秒输入。
- **保存字数复用**：`flushSave` 新增 `pendingWordCount` 缓存（与 `pendingMarkdown` 同步设置/清空/失败恢复），落盘时不再重复 `countWords(md)` 全量扫描；切章、重载、外部刷新同样重置缓存。
- **构建分包**：`vite.config.ts` 的 `rollupOptions.output.manualChunks` 将 Vue 运行时、ProseMirror 编辑器与其余依赖拆为 `vue` / `editor` / `vendor` 独立 chunk；`vite build` 输出 `index 235.55 kB (gzip 74.98 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`，原主包 641.22 kB/gzip 219.50 kB 的 >500 kB 告警消失。

### 新增

- **今日写作进度**：`stores/app.ts` 按自然日在本机 `localStorage`（键 `wenhuo:daily-words`）累计正文落盘后新增字数，跨日期自动归零；不进入书稿目录、sqlite、快照、备份或完整数据包。`EditorPane.vue` 底部状态栏新增 `.daily-goal`：显示「今日 N / 目标」和 46×4 进度条，达标变绿，窄屏 ≤1020px 隐藏进度条保留数字。
- **每日字数目标设置**：`AppSettings` 与主进程 `DEFAULT_SETTINGS` 新增 `dailyGoal`（默认 2000，规范化 0–20000、0 表示关闭目标）；`SettingsModal.vue` 字体与排版分组新增「每日字数目标」滑杆（0–10000 步进 100）与说明。
- **术语与 ADR**：新增 `docs/L0_宪法/adr/ADR-0011-流畅度与写作手感升级.md`；`01_术语表.md` 升 1.6 新增 TERM-43「今日写作进度」；`00_项目宪法.md` 未修改。

### 修复

- **当前章行退出章纲**：在章纲视图点击当前章所在行，现在回到正文预览（`selectChapter` 仅对同章生效）；点击其它章仍保留章纲视图，便于连续写多章大纲。
- **章纲/卷纲视图插入正文可见**：`insertTextAtEnd` 在 `outline` / `volume-outline` 视图收到灵感「插入正文」时先 `setEditorMode('preview')` 切回轻预览并等待视图挂载，再把文本插入正文末尾，不再悄悄修改用户看不到的正文；若视图尚未挂载则退回 Markdown 追加并在重建后可见。

### 验证

- `node --test tests/storage.test.cjs` 12/12 通过（新增 `dailyGoal` 默认 2000、0/负数归 0、5000 保留、999999 截到 20000 断言）；`node tests/e2e.cjs` 33 个检查点 `ALL PASSED`（0 页面错误，新增 17g：底栏今日目标默认 2,000 与保存后增量、localStorage 持久化、落盘后侧栏当前章字数与底栏一致、章纲视图点当前章回正文、章纲视图灵感插入自动回预览并保存）；`npx vite build` 成功（153 modules、分包输出无 >500 kB 警告）；`node tests/smoke-packaged.cjs` 5 步 `ALL PASSED`（补打包版今日进度显示与 localStorage 断言）；`npm run check:repo` 输出 `PASS`。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.9.0`；`Wenhuo-Setup-1.9.0.exe`（95,821,737 B，SHA-256 `5a8c8db603f8580fe6e1c8e2a474a4feb74cbc87af716e41950aafa153aba397`）、`Wenhuo-1.9.0-Portable.7z`（78,787,058 B，顶层 `Wenhuo-1.9.0-Portable/`，SHA-256 `6e5fcf415e22c47d54134e7b105d8aa433705b84b2e16867b5cc75d7891ab29b`）；`release\win-unpacked` 目录版 312,328,001 B；Gitee 发行版 `v1.9.0` 两个附件匿名直链 HTTP 200。
- **文档与素材**：重渲染 V1.9.0 下载卡片；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31 同步；`00_项目宪法.md` 未修改。

## [1.8.0] — 2026-12-17

写作台顺手度升级。按 ADR-0010 在不改动任何数据库 schema、书稿目录与文件格式的前提下，把写作页高频操作收拢到顺手位置：Ctrl+K 命令面板、Aa 排版速调浮层、F1 快捷键与写作小贴士、章纲/卷纲模板复制与剪贴板粘贴、空书稿空状态「新建第一章」，并为旧设置自动补全新增的 2 条默认快捷键。

### 新增

- **命令面板**：新增 `src/components/CommandPalette.vue`，写作页按 `Ctrl+K` 或点顶栏「跳转」按钮打开；分「快捷动作 / 卷纲 / 跳转到章节」三组，按关键词多词包含过滤，`↑`/`↓` 选择、`Enter` 执行、`Esc` 关闭，打开时纳入 `modalStack` 且全局快捷键暂停响应；动作覆盖切换轻预览/源码/章纲/卷纲、专注、导出、快照、检索替换、立即保存、在当前卷新增一章、新增一卷、打开设置、快捷键帮助与返回书架。
- **Aa 排版速调浮层**：新增 `src/components/QuickStylePopover.vue`，顶栏「Aa」弹出 296px 浮层：四主题色圆点（炉火/暖纸/玄墨/雾白）、字号 14–28px（A−/A+）、行间距三档（1.7× 紧凑 / 1.9× 标准 / 2.15× 舒展）、正文栏宽三档（680 适读 / 760 标准 / 860 宽屏）；本地响应式值即时反映，串行调用 `store.updateSettings` 自动保存；「恢复默认」只复位字号 19px / 行距 1.9 / 栏宽 760；`document` pointerdown 外部关闭与 `window` keydown 捕获 Esc 关闭；尊重 `prefers-reduced-motion`。
- **快捷键与写作小贴士**：新增 `src/components/ShortcutsHelp.vue`（`wide` 弹窗），`F1` 或顶栏信息图标打开；读取 `store.settings.shortcuts` 合并默认值后展示当前实际绑定（含自定义键位），另列章纲/卷纲入口、Esc、Ctrl+B/I 与拖入导入固定按键，以及三条写作小贴士。
- **章纲/卷纲模板复制与粘贴**：`EditorPane.vue` 章纲与卷纲工具条右侧新增 `.outline-io` 分组（「复制模板」「粘贴」虚线胶囊按钮）；复制生成含书名、卷章名与六段小标题的 Markdown 成品模板；粘贴读取剪贴板纯文本，在当前光标/选区处插入并走既有 700ms 自动保存队列（章纲写 `05_章纲/第NN卷/第NNNN章.md`，卷纲写 `05_章纲/第NN卷/_卷纲.md`）。主进程新增 `clipboard:writeText` / `clipboard:readText` 两个仅本机纯文本 IPC（Electron `clipboard` 模块，不联网、不入库）；`src/api.ts` 暴露 `writeClipboardText` / `readClipboardText`。
- **空状态一键开写**：`EditorPane.vue` 无章节且非卷纲视图时，空白页中央新增「新建第一章」主按钮；已有卷在当前卷建章，无卷先建第一卷。
- **快捷键扩展与兼容**：`src/utils/shortcuts.ts` 与 `electron/services/library.cjs` 的 `DEFAULT_SHORTCUTS` 同步新增 `open-command`（`Ctrl+K`，写作组）与 `open-help`（`F1`，全局组），默认命令 15 → 17 条；`isValidShortcut` 允许单键 `F1–F12`；`_normalizeSettings` 将新键合并进旧设置并保留既有自定义绑定。`WriterView.vue` 顶栏新增「跳转」胶囊按钮（含 `Ctrl K` 键帽，≤1240px 收为图标）、`Aa` 入口与帮助按钮，并接入 `open-command` / `open-help` 与动作映射。
- **术语与 ADR**：新增 `docs/L0_宪法/adr/ADR-0010-写作台顺手度升级.md`；`01_术语表.md` 升 1.5 新增 TERM-42「命令面板」；`00_项目宪法.md` 未修改。

### 验证

- `node --test tests\storage.test.cjs` 12/12 通过（本版无 schema 与存储层改动）；`node tests\e2e.cjs` 32 个检查点 `ALL PASSED`（0 页面错误，新增 17f：卷纲/章纲模板复制校验、剪贴板写入标记后粘贴进卷纲并自动保存 `_卷纲.md`、Ctrl+K 打开命令面板搜索「卷纲」并 Esc 关闭、点顶栏「跳转」搜索「轻预览」回车切换视图、Aa 浮层 A+ 字号 +1 与恢复 19px 及 Esc 关闭、F1 快捷键与写作小贴士）；`npx vite build` 成功（153 modules，主 JS 641.22 kB / gzip 219.50 kB）；`node tests\smoke-packaged.cjs` 5 步 `ALL PASSED`（新增打包版 Ctrl+K 命令面板与剪贴板 IPC）；`npm run check:repo` 输出 `PASS`。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.8.0`；`Wenhuo-Setup-1.8.0.exe`（95,822,071 B，SHA-256 `6386bc3c44c2fe8cbb31c0a44b882bc60eba511c7fee61c84f74c0d3f409d9c5`）、`Wenhuo-1.8.0-Portable.7z`（78,788,395 B，顶层 `Wenhuo-1.8.0-Portable/`，SHA-256 `7ff5db5dd53497ad1f67bdbb21adf5b2af3f1769f8a009a33320a8a7674efd78`）；`release\win-unpacked` 目录版 312,324,103 B；Gitee 发行版 `v1.8.0` 两个附件匿名直链 HTTP 200。
- **文档与素材**：重渲染 V1.8.0 下载卡片，新增 `docs/assets/readme/command-palette.png` 与 `quick-style.png`；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31 同步；`21_数据结构与文件规范.md` 注明本版无 schema 变更与快捷键 17 键自动补键；`00_项目宪法.md` 未修改。

## [1.7.0] — 2026-12-17

新增卷纲（每卷独立大纲）与卷纲/章纲合并导出。每一卷除各章章纲外再拥有一份独立的卷纲，用来写卷定位、主线、关键事件、人物走向、伏笔与卷末收束；导出大纲时按「卷 → 卷纲 → 各章章纲」合并分享。依据 ADR-0009 在 `05_章纲/第NN卷/` 新增 `_卷纲.md`，局部库升级到 v3（只新增 `volume_outlines` 索引表，不存卷纲正文）。

### 新增

- **卷纲视图**：编辑器顶栏视图分段新增第 4 项「卷纲」（`volume-outline` 模式），卷纲专用头部显示「第N卷」与可直接编辑的卷名输入框（走 `api.updateVolume`，允许留空）；下方 `.volume-outline-view` 提供「本卷卷纲」徽章与卷定位 / 主线 / 关键事件 / 人物走向 / 伏笔 / 卷末收束六个提示词胶囊，点击在末尾插入 `【卷定位】` 等占位；独立 `textarea.volume-outline-input` 自由输入，按钮与关闭窗口时同步落盘未保存卷纲（`volume:outline-save-sync`）。
- **侧栏卷纲入口与已写标记**：卷行新增常显卷纲按钮 `.row-outline-btn`（已写卷纲加 `.has-outline` 高亮，当前编辑加 `.active` 且卷行加 `.outline-active`），右键与更多菜单新增「写本卷卷纲」；回收站中的卷项显示卷纲字数；点击卷纲按钮或顶栏「卷纲」进入当前卷（无当前章时取首卷）。
- **独立存储与局部库 v3**：卷纲写入 `05_章纲/第NN卷/_卷纲.md` 独立 Markdown，清空后删除文件并归零；`book.sqlite` 升到 `BOOK_SCHEMA_VERSION=3` 新增 `volume_outlines(volume_id PK, word_count, updated_at, FK volumes ON DELETE CASCADE)` 与 `idx_volume_outlines_updated`，v1→v2→v3、v2→v3 迁移前自动备份旧库到 `04_导出备份/数据库迁移备份/`，为全部卷（含回收站）补 0 行并保留既有 `chapter_outlines`。
- **卷生命周期联动**：新建卷补 0 行索引；`getState()` 为卷与回收站卷附加 `outlineWordCount/hasOutline`；复制卷时复制 `_卷纲.md` 并写同字数索引；软删除保留、恢复可读；彻底删除清理 `_卷纲.md` 与索引行；卷纲保存同步更新卷 `updated_at` 与 `book_info.last_edited_at`；备份 ZIP、自动备份、完整数据 ZIP/文件夹导入自动携带。
- **大纲（卷纲 + 章纲）合并导出**：导出弹窗「导出内容」升级为「书稿正文 / 大纲（卷纲 + 章纲）」，显示已写卷纲数与章纲数，按卷列表显示每卷 `卷纲 N 字` 或 `卷纲未写`；`library.buildExport` 在整书/按卷范围把卷纲合并到卷标题与各章章纲之前（MD `### 卷纲`、TXT 纯文本、HTML `article.volume-outline`、EPUB 独立 XHTML 页与 nav 项并排在章纲前），只有卷纲没有章纲的卷也会输出，按章范围仅输出所选章章纲；说明与空范围校验按卷纲或章纲口径判断。
- **术语与 ADR**：新增 `docs/L0_宪法/adr/ADR-0009-卷纲独立Markdown与局部库v3.md`；`01_术语表.md` 升 1.4 新增 TERM-41「卷纲」并更新 TERM-35/36 与固定视图文案；`00_项目宪法.md` 未修改。

### 验证

- `node --test tests\storage.test.cjs` 12/12 通过（新增 schema v3 与 `volume_outlines` 断言、v1→v3 与 v2→v3 自动备份迁移、卷纲独立文件与字数索引、不入库、大纲 MD 卷纲在章纲前、按卷只含卷纲、按章不含卷纲、TXT/HTML/EPUB 卷纲输出、复制卷携带、软删保留/恢复/彻底删除清文件、清空归零、备份 ZIP 与完整数据 ZIP 含 `_卷纲.md`）；`node tests\e2e.cjs` 31 个检查点 `ALL PASSED`（0 页面错误，新增 17e 卷纲编辑、侧栏标记、卷名在卷纲头部编辑、切章退出后保留、整书大纲导出与按卷选择器状态）；`npx vite build` 成功（144 modules，主 JS 620.50 kB / gzip 212.99 kB）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`；`npm run check:repo` 输出 `PASS`。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.7.0`；`Wenhuo-Setup-1.7.0.exe`（95,815,887 B，SHA-256 `d17ac3a5288dded69d6c1b7dafc9e5c0a9c7c8b6c8d526c87681e18089b46a3a`）、`Wenhuo-1.7.0-Portable.7z`（78,782,541 B，顶层 `Wenhuo-1.7.0-Portable/`，SHA-256 `a25238d627d4769c3d1932aef22e694395fbbf485013c4651d0be56af63812a9`）；`release\win-unpacked` 目录版 312,291,761 B；Gitee 发行版 `v1.7.0` 两个附件匿名直链 HTTP 200。
- **文档与素材**：重渲染 V1.7.0 下载卡片，新增卷纲演示截图 `docs/assets/readme/volume-outline.png`；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31 同步；`21_数据结构与文件规范.md` 按 ADR-0009 更新 v3 DDL、`_卷纲.md` 与迁移；`00_项目宪法.md` 未修改。

## [1.6.0] — 2026-12-17

升级设定卡片体系与关系图谱。设定类型不再锁定为人物/势力/地点/道具，可自由新增、改名、删除与排序；支持大弹窗逐项编辑、固定模板复制与粘贴批量建卡（含一键 16 境界模板）、字段值同名自动关联（类 MySQL 思路）、地点「上级地点」多级包含、设定页底部关系图谱与放大双栏弹窗、卡片详情关联跳转并返回。依据 ADR-0008 新增 `02_设定资料/_types.json` 类型元数据，局部库保持 v2、全局库保持 v1，不新增 AI/联网能力。

### 新增

- **设定类型自由管理**：`02_设定资料/_types.json`（`{ version:1, types:[{name,fields,order}] }`）保存类型顺序与字段预设；设定页可新建类型（宗门、境界、功法、法器、灵物、种族、事件等任意名称），类型管理弹窗支持改名、删除、上移/下移与字段预设；删除类型时其下卡片迁移到保留类型「未分类」，先写卡片再写类型列表；备份 ZIP 与完整数据迁移自动携带 `_types.json`。
- **「全部」与各类型下新建**：类型筛选新增「全部」并显示每类计数；底部固定「新建设定卡片」与「模板创建」；保存未知类型时自动登记到类型列表。
- **大弹窗逐项编辑**：新增 `CardEditorModal.vue`（`xwide` 弹窗），可填写类型、名称、排序与任意自定义字段；切换类型且字段全空时自动填入该类型预设字段；编辑已有卡片同样可改排序并新增字段。
- **固定模板与批量建卡**：弹窗左侧提供「固定模板」（`【类型】/【名称】/【顺序】/【字段】`、全角冒号约定、`---` 分隔、注释行与排序说明）并一键复制（剪贴板失败时降级为可选中文本域）；右侧粘贴后 180ms 防抖解析并预览前 40 张，显示「已解析 N 张卡片」与逐条错误/警告；`parseCardTemplate` 支持全角/半角冒号、空字段丢弃、`order` 须为 ≥1 整数（否则警告并排后）、缺名称报错「第 N 张卡片缺少【名称】」、单次最多 200 张；保存按钮显示「保存 N 张卡片」，保存后按 `order` 升序展示并标注 `#序号`。
- **16 境界一键模板**：设定页提供「16 境界批量模板」快捷入口，若尚无「境界」类型则自动追加预设类型并打开模板弹窗，数量默认 16，粘贴保存后按顺序生成 16 张境界卡片。
- **字段值同名自动关联**：新增 `src/utils/cardRelations.ts`；字段值中出现的完整卡片名称自动建立关联，支持 `[[名称]]` 包裹与顿号/逗号/分号/斜杠/竖线/换行多值拆分，自动去除「（注释）」；同名多张卡片存在歧义时不连线；双方均为「地点」且字段 key 属于 `上级地点/上级/所属地点/隶属/父级/上级地域` 或含「上级」时生成 `hierarchy` 层级边；跨类型与同类型关联均支持。
- **关系图谱**：新增 `RelationGraph.vue`（只渲染传入节点，紧凑 380×270、全尺寸 760×460，多环布局、互指边弯曲、唯一 pattern id、类型色调）与 `RelationGraphModal.vue`（左侧图谱、右侧 300px 关联明细与「暂未连线的卡片」3 列胶囊区；≤980px 单列）；设定页底部始终显示当前范围关系图谱（所选类型含直接邻居，最多 6 条关联摘要，未连线卡片单独提示数量），可点「放大」查看并点击节点/明细/未连线胶囊跳转。
- **详情跳转与返回**：新增 `CardDetailModal.vue`；关联字段值显示为可点击 `.jump-chip`，并列出上级地点、下级地点与被关联卡片；弹窗内维护 `detailHistory`，可连续跳转并「返回上一张」；保留编辑与删除。
- **术语与 ADR**：新增 `docs/L0_宪法/adr/ADR-0008-设定类型元数据与字段同名关联.md`；`01_术语表.md` 升 1.3 新增 TERM-37 设定类型、TERM-38 关系图谱、TERM-39 固定模板、TERM-40 批量建卡；`00_项目宪法.md` 未改。

### 修复

- 修复批量保存/保存卡片/保存类型时把 Vue 响应式 Proxy 直接传给 Electron IPC 导致结构化克隆失败、模板弹窗无法保存的问题：`src/api.ts` 对写入载荷统一做 JSON 深拷贝后发送。
- 修复旧端到端步骤仍使用旧「保存卡片」按钮选择器的问题，并同步更新版本断言到 1.6.0。

### 验证

- `npx vite build` 成功（144 modules，主 JS 610.05 kB / gzip 210.84 kB）；`node --test tests\storage.test.cjs` 10/10 通过（新增类型元数据、批量保存、`order` 排序、16 境界模板解析与报错用例）；`node tests\e2e.cjs` 29 个检查点 `ALL PASSED`（0 页面错误，新增 17d 覆盖类型管理、16 境界模板、5 张关联卡片、三级地点、图谱放大与详情跳转返回）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`；`npm run check:repo` 输出 `PASS`。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.6.0`；`Wenhuo-Setup-1.6.0.exe`（95,813,152 B，SHA-256 `45835d38ead0657627a7a80d319b1f0d791d19c9c7af768befe09116c24cb73d`）、`Wenhuo-1.6.0-Portable.7z`（78,779,808 B，顶层 `Wenhuo-1.6.0-Portable/`，SHA-256 `f7092cffa1b546d0f97f4a52a07e1a9b833a4e626e41eefc762d7c88d8bc6e2d`）；`release\win-unpacked` 目录版 312,272,933 B；Gitee 发行版 `v1.6.0` 两个附件匿名直链 HTTP 200。
- **文档与素材**：重渲染 V1.6.0 下载卡片，新增设定演示截图 `docs/assets/readme/settings-relations.png`、`settings-template.png`、`settings-graph.png`；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31 同步；`21_数据结构与文件规范.md` 按 ADR-0008 更新 `_types.json` 与卡片 `title/order`；`00_项目宪法.md` 未修改。

## [1.5.0] — 2026-12-17

新增章纲（每章独立大纲）与大纲导出。每章除正文外可自由写本章大纲并永久保存到书稿文件夹；导出时可把整书、所选卷或所选章的章纲合并成一份大纲分享给他人。依据 ADR-0007 将书稿文件夹新增 `05_章纲/`、局部库升级到 v2（仅新增索引表，不存章纲正文）。

### 新增

- **章纲视图**：编辑器顶部视图分段改为「轻预览 / 源码 / 章纲」，纸页顶部保留紧凑章节头；章纲区带暖色渐变条「本章章纲」、提示与人物 / 场景 / 情节 / 伏笔 / 转折五个提示词胶囊，点击在末尾插入 `【人物】` 等占位并聚焦；独立 `textarea.outline-input` 自由输入、自动增高；700ms 防抖自动保存，底部状态栏显示章纲字数与保存状态，关窗时通过 `chapter:outline-save-sync` 同步落盘。
- **独立存储**：章纲写入 `05_章纲/第NN卷/第NNNN章.md` 独立 Markdown，路径由章节内容路径推导；`book.sqlite` 只新增 `chapter_outlines(chapter_id, word_count, updated_at)` 与 `idx_outlines_updated` 索引（`BOOK_SCHEMA_VERSION=2`），不存章纲正文；清空章纲删除文件、字数归零。
- **联动与迁移**：章跨卷移动/复制章/复制卷同步移动或复制章纲；彻底删除章/卷清理章纲文件与索引，回收站软删除保留；打开旧 v1 书稿前自动备份到 `04_导出备份/数据库迁移备份/` 并迁移、为全部旧章节补 `chapter_outlines` 行、补齐 `05_章纲/` 目录；备份 ZIP 与完整数据迁移包自动携带章纲。
- **侧栏标记**：已写章纲的章行在标题后显示 `.row-outline-mark` 小图标（`title`/`aria-label`「本章已写章纲」）。
- **大纲导出**：导出弹窗顶部新增「导出内容：书稿正文 / 章纲」两张选择卡（章纲卡显示「已写 N / M 章」），标题随内容切换为「导出书稿 / 导出章纲」；章纲可按整书、按卷、按章合并导出为 Markdown、TXT、EPUB 3、单文件 HTML；按章列表中未写章纲的章置灰不可勾选并标「未写章纲」；范围全空时提示错误不弹保存框；MD 文首 `# 书名 · 大纲`、卷 `##`、章 `###`，TXT 无标记，HTML `h1.doc-title` 为「书名 · 大纲」且章纲段落无首行缩进，EPUB `dc:title` 为「书名 · 大纲」且每章章纲独立阅读页。
- **术语与 ADR**：新增 `docs/L0_宪法/adr/ADR-0007-章纲独立Markdown与05章纲目录.md`；`01_术语表.md` 升 1.2 新增 TERM-35「章纲」、TERM-36「大纲导出」；`00_项目宪法.md` 未改。

### 验证

- `node --test tests\storage.test.cjs` 9/9 通过（新增章纲读写/空删除/状态字段/移动/复制/彻底删除/大纲导出 MD/TXT/HTML/EPUB 与空范围报错/单书备份含 `05_章纲/`，以及旧 v1 库自动备份并迁移到 v2）；`node tests\e2e.cjs` 29 个检查点 `ALL PASSED`（0 页面错误，新增 17b 章纲、17c 大纲导出，完整数据 ZIP 断言含 `05_章纲/`）；`npx vite build` 成功；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`；`npm run check:repo` 输出 `PASS`。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.5.0`；`Wenhuo-Setup-1.5.0.exe`（95,796,898 B，SHA-256 `5de7dc7e371c6e56a8f3d9d081b7a830cd68bf7c3cced27384064cda0a85b9ea`）、`Wenhuo-1.5.0-Portable.7z`（78,762,176 B，顶层 `Wenhuo-1.5.0-Portable/`，SHA-256 `98e6f0adb0e248055c845b28f67e755bfa19f15b5570304b2d86b98bd7f446fe`）；`release\win-unpacked` 目录版 312,197,802 B；Gitee 发行版 `v1.5.0` 两个附件匿名直链 HTTP 200。
- **文档与素材**：重渲染 V1.5.0 下载卡片，新增章纲演示截图 `docs/assets/readme/outline.png`；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31 同步；`21_数据结构与文件规范.md` 按 ADR-0007 更新 `05_章纲/`、v2 DDL 与迁移；`00_项目宪法.md` 未修改。

## [1.4.5] — 2026-12-16

安装向导目录页视觉与路径逻辑修复。修复 V1.4.4 自定义目录页中「浏览...」按钮过窄导致文字只显示「览」的问题，并重排页面、补强路径边界逻辑；不改动应用数据、数据结构与主界面。

### 修复

- **「浏览...」按钮显示不完整**：原布局 `${NSD_CreateBrowseButton} -16u 43u 12u 15u "浏览..."` 宽度仅 12u，文字被裁掉只剩「览」。新版把输入框改为 `10u 45u -82u 14u`（按对话框宽度自适应）、按钮改为 `-68u 44u 58u 15u "浏览..."`，右侧保留 10u 边距，按钮文字完整显示并与输入框底部对齐。
- **目录页美化**：分组标题改为「安装位置」；说明文案、输入框、按钮与底部「示例：选择 E:\Apps 后，将安装到 E:\Apps\wenhuo-writer。」分层排布；分组框高度调整为 80u，页面留白更均衡；副标题统一为「选择文火要安装到的文件夹。」。
- **路径逻辑补强**：`WenhuoEnsureSubdir` 同时去除末尾 `\` 与 `/`（保留 `E:\`、`E:/` 盘符根），后缀判断同时兼容 `\wenhuo-writer` 与 `/wenhuo-writer`，避免混合斜杠重复追加；`WenhuoDirectoryChanged` 支持手动输入 `E:/` 即时补全为 `E:/wenhuo-writer`；`WenhuoDirectoryBrowse` 以当前目标父目录（自动去掉末尾 `\wenhuo-writer` 或 `/wenhuo-writer`，盘符根补成 `E:\`）作为选择起点，选定后同时更新 `$INSTDIR` 与输入框；离开页时若规范化结果为空则回退原 `$INSTDIR`，不会清空路径。

### 验证

- **真实图形安装向导实测**：启动最终构建的 `Wenhuo-Setup-1.4.5.exe`，目录页「浏览...」按钮文字完整显示、布局正常；点「浏览...」在文件夹选择框中选定父目录并确定后，输入框即时显示 `C:\Users\miracle\Documents\wenhuo-writer`；手动输入 `E:/` 即时补全为 `E:/wenhuo-writer`。
- 用临时父目录 `...\Temp\wh-live-test-145\Apps` 完成安装，文件完整落在 `...\Apps\wenhuo-writer`（含 `文火.exe`、`resources`、`locales`、`Uninstall 文火.exe`），桌面与开始菜单 `文火.lnk` 正常创建；以 `/currentuser /S` 静默卸载后目录与快捷方式清理干净，临时测试目录已删除。
- `node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.4.5）；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.4.5` 两个附件匿名直链 HTTP 200。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.4.5`；`Wenhuo-Setup-1.4.5.exe`（95,793,725 B，SHA-256 `33d87be94a83e838bdfd0ccece7f457c7e1af30517d47d280201398b023aedc2`）、`Wenhuo-1.4.5-Portable.7z`（78,759,238 B，顶层 `Wenhuo-1.4.5-Portable/`，SHA-256 `03d36640f475ac32f805b00bdaddbfd35a98d9113b95be3a11f7c1ac6e278693`）；`release\win-unpacked` 目录版 312,177,086 B。
- **文档与素材**：重渲染 V1.4.5 下载卡片（`docs/assets/readme/download-setup.png`、`download-portable.png`）；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/22/23/30/31 版本与产物口径同步；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

## [1.4.4] — 2026-12-16

安装向导目录页即时显示修复。把默认目录页替换为自定义 nsDialogs 目录页，使自选父目录后输入框立即显示追加 `wenhuo-writer` 后的完整安装路径；不改动应用数据、数据结构与界面。

### 修复

- **选择父目录后输入框即时刷新**：`build/installer.nsh` 先 `!undef allowToChangeInstallationDirectory` 跳过 electron-builder 默认 `MUI_PAGE_DIRECTORY`，再通过 `customPageAfterChangeDir` 插入 `Page custom WenhuoDirectoryCreate WenhuoDirectoryLeave`；点「浏览...」选择父目录并由 `nsDialogs::SelectFolderDialog` 返回后，立即调用 `WenhuoEnsureSubdir` 规范化并 `${NSD_SetText}` 写回路径输入框（`$WenhuoDirEdit`），不再等离开页面才在后台追加。
- **手动输入保护**：`WenhuoDirectoryChanged` 在用户手动输入恰好为 `X:\` 这类盘符根时即时补全为 `X:\wenhuo-writer`，正常逐字输入其它路径时不打断；`$WenhuoDirUpdating` 防止程序写回输入框触发递归。
- **落点与显示一致**：`WenhuoDirectoryLeave` 读取输入框文本，规范化后写入 `$INSTDIR`（空值回退规范化 `$INSTDIR`）；`instFilesPre` 在静默安装等非页面路径下再次兜底规范化；自定义页页眉通过 `$HWNDPARENT` 的 1037/1038 控件 `SendMessage 0x000C` 写入（因 `installer.nsh` 在 MUI2 之前被 include，不能直接调用 `MUI_HEADER_TEXT`）。
- **路径规范化保留**：盘符根（`E:\` → `E:\wenhuo-writer`）、普通目录（`E:\Apps` → `E:\Apps\wenhuo-writer`）、末尾反斜杠、大小写不敏感、已含 `wenhuo-writer` 不重复追加，且不把 `wenhuo-writer-old` 误判为已包含。

### 验证

- **真实图形安装向导实测**：启动 `Wenhuo-Setup-1.4.4.exe`，从「安装选项」点下一步直接进入自定义目录页（标题「选择安装位置」，初始值 `C:\Users\miracle\AppData\Local\Programs\wenhuo-writer`）；点「浏览...」选择父目录 `C:\Users\miracle` 后输入框即时显示 `C:\Users\miracle\wenhuo-writer`；再把输入框改为临时父目录 `...\Temp\wh-live-test\Apps` 并点「安装(I)」，安装完成后文件完整落在 `...\Temp\wh-live-test\Apps\wenhuo-writer`（含 `文火.exe`、`resources`、`locales`、`Uninstall 文火.exe`），桌面与开始菜单 `文火.lnk` 正常创建；以 `/currentuser /S` 静默卸载后，安装目录与两处快捷方式清理干净，临时测试目录与诊断安装器已删除。
- `node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.4.4）；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.4.4` 两个附件匿名直链 HTTP 200。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.4.4`；`Wenhuo-Setup-1.4.4.exe`（95,793,568 B，SHA-256 `b6c94f2d67211f348804d4735b0627e1880409d3b846ab79d48d164fe07bcac7`）、`Wenhuo-1.4.4-Portable.7z`（78,759,160 B，顶层 `Wenhuo-1.4.4-Portable/`，SHA-256 `a6553d7661e83b523fda76120d700acf8e7307906f2c06f3eb834718ea25c942`）；`release\win-unpacked` 目录版 312,177,086 B。
- **文档与素材**：重渲染 V1.4.4 下载卡片（`docs/assets/readme/download-setup.png`、`download-portable.png`）；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/22/23/30/31 版本与产物口径同步；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

> 更早版本（1.4.3 及以前）的完整变更记录见 [CHANGELOG_ARCHIVE.md](CHANGELOG_ARCHIVE.md)。
