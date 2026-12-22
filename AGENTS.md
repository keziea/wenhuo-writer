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

## 4. 当前项目状态（2026-12-22）

| 项 | 值 |
|---|---|
| 当前版本 | **文火 V1.15.1**（`package.json` version `1.15.1`） |
| 已交付范围 | REQ-001 → REQ-074（74 条）；FEAT-001 → FEAT-061（61 条，全部「已完成」）；V1.5.0 新增章纲与大纲导出；**V1.6.0 按 ADR-0008 新增设定卡片体系与关系图谱**；**V1.7.0 按 ADR-0009 新增卷纲（每卷独立大纲）**；**V1.8.0 按 ADR-0010 新增写作台顺手度升级**（`CommandPalette.vue` Ctrl+K 命令面板、`QuickStylePopover.vue` Aa 排版速调、`ShortcutsHelp.vue` F1 帮助、模板复制粘贴、空状态新建第一章，快捷键 17 条）；**V1.9.0 按 ADR-0011 完成流畅度与写作手感升级**（输入期停止每键写索引 + `liveWordDelta` 差量字数、ProseMirror 80ms 节流 + `editorBridge.flushPendingEdit` 冲刷 + `pendingWordCount` 复用、Vite `manualChunks` 分包、底栏今日写作进度 `wenhuo:daily-words` 与 `dailyGoal` 每日目标、章纲视图两处修复）；**V1.10.0 按 ADR-0012 新增 AI 书稿模板包**：书架顶栏「AI 书稿模板」三步式弹窗（`AiTemplateModal.vue`）；`electron/templates/ai-book/` 9 个纯文本模板（完整说明、提示词、`wenhuo-book.json` 清单、示例、空正文、卷纲/章纲、`_types.json`、`卡片清单.md`）；`aiTemplate.cjs` 校验清单/路径/卷章命名/上限并解析单文件文本包；`library.exportAiTemplate` 原子打包 `文火AI书稿模板/` ZIP；`importAiTemplate` 支持 ZIP（`extractZipSafely`）、文件夹（`locateProjectRoot` 最多 4 层）与粘贴单文件文本包（`===WENHUO-FILE: 路径===` / `===WENHUO-END===`，兼容代码围栏、忽略 `.meta`/`.sqlite`），读取正文/卷纲/章纲/类型/卡片（复用固定模板解析）/灵感，由 `bookStore.createFromProject` 生成真实书稿文件夹与局部库 v3，失败完整回滚；主进程新增 `aiTemplate:prompt/export/importFile/importFolder/importPaste` 5 个本地纯文本 IPC；CONST-002 按 ADR-0012 修订为「完全离线、零内置 AI」（无模型/联网调用，允许本地纯文本模板交接外部 AI）；**V1.11.0 按 ADR-0013 新增书稿重名自动编号与外部删除容错**：`library.cjs` 的 `duplicateOrdinalSuffix` / `uniqueFolderPath` / `exportAllData` 将重名目录改为原名末尾追加 `002`、`003`、`004…`（空书名 `未命名书稿002…`，开新书/AI 模板导入/完整数据迁移统一）；新增 `getRegistryEntry`、`_isBookRegistrationUsable`、`pruneStaleRegistry` 自愈清理失效登记（关闭缓存、删 `book_registry` 行、清 `lastOpenedBookId`），`getBook` 缺失文件夹抛 `BOOK_FOLDER_MISSING`；`main.cjs` `confirmDeleteBook` 对已失效书稿文件夹弹「移除失效书稿记录」确认后 `unregisterBook`，文件夹存在但缺 `.meta/book.sqlite` 仍可整夹入系统回收站；`ShelfView.vue` 提示区分失效移除与移入回收站，`stores/app.ts` 打开失败自动 `refreshBooks`，`BookCard.vue` 增 `data-book-id`；**V1.12.0 按 ADR-0014 修复登记编号失配并全面加固建书/删除链路**：`library.cjs` 新增 `reconcileRegistry`（逐行自愈：文件夹或 `.meta/book.sqlite` 缺失→清登记/缓存/上次打开；可读时读 `book_info.id`，与登记 `book_id` 失配→`_rekeyRegistration` 清同路径/同编号冲突后按内部编号重绑并同步 `lastOpenedBookId`；元数据损坏或缺 `book_info`→保留登记、返回 `broken:true` 占位卡 `_fallbackSummary`；末尾清孤儿 `lastOpenedBookId`），`pruneStaleRegistry` 保留为别名；`listBooks`/`createBook`/`importBookFolder`/`importAllData`/`importAiTemplate`/`exportAllData`/`runAutoBackup` 均接入自愈；`getBook` 发现内部编号失配时关缓存、重绑并抛 `BOOK_ID_REKEYED`；新增 `forgetBook(bookId, folderPath)` 按编号+路径无条件清理登记/缓存/上次打开（登记不存在也不抛错），`unregisterBook` 改调它，`_register` 同路径残留旧编号先替换不再撞 UNIQUE；`sanitizeFileName` 规避 Windows 保留设备名（`CON/PRN/AUX/NUL/COM1-9/LPT1-9` 追加 `_`）；`createBook` 前置自愈、父目录为文件中文报错、`fs.mkdirSync` 失败包装、从 `BookStore.create` 到 `openBook` 全程 try/catch 失败回滚（关缓存/删登记/清上次打开/删本次新建文件夹）；`importBookFolder`/`importAiTemplate` 改用 `_register`；`main.cjs` `confirmDeleteBook(bookId)` 重写：先取登记再自愈，幽灵卡直接 `forgetBook` 返回成功，文件夹不存在弹「移除失效书稿记录」确认后 `forgetBook`，文件夹存在则 `shell.trashItem`（失败但目录已消失按缺失清理；回收站不可用弹「永久删除书稿文件夹」二次确认后 `fs.rmSync`），成功路径统一 `forgetBook`；前端 `ShelfView.vue` 窗口聚焦 250ms 防抖自动刷新书架（弹窗/右键时不刷）、删除失败也先刷新再提示、成功提示新增永久删除/损坏卡提示，`BookCard.vue`/`BookRow.vue` 对 `broken` 显示「无法读取」徽章与「右键可删除，或从备份恢复」，`api.ts` 增 `broken?`/`brokenReason?`/`orphan?`/`permanent?`，`style.css` 增 `.badge.broken`；局部库 v3、全局库 v1、书稿文件格式与快捷键 17 条均未变；存储层测试 15/15、端到端全部阶段（含步骤 22–27）、打包冒烟 5 步与 `npm run check:repo` 通过；V1.12.0 安装版与绿色便携版已发布公开 Gitee 发行版 `v1.12.0`；**V1.13.0 按 ADR-0015 完成打开书稿流畅度与设定跨类型关联**：`Library` 新增 `_cardsCache`（`_readCardsFromDir` 按 `mtimeMs/size/ctimeMs` 复用卡片、`_forgetCardCacheFile` 清单文件）、`_verifyCache`（按 `.meta/book.sqlite` 指纹复用 `book_info.id`）、`loadBookAux` 与 IPC `books:aux` 一次返回 `{cards,cardTypes,inspirations}`，`listCardTypes` 复用卡片缓存，`openBook`/`reconcileRegistry` 各自单次 `_persistGlobal`，`BookStore.getInfoId` 轻量查编号、`_coverCache` 按封面文件指纹缓存 base64；`stores/app.ts` `openBookById` 只等 `books:open` + 当前章即切写作页，设定/灵感后台加载（`auxLoading`/`auxLoadError`/`ensureAuxLoaded`、`bookOpenSeq`/`auxLoadSeq` 防串书），`AuxPanel.vue` 载入态/重试与 `.setting-card` `content-visibility:auto`；重写 `cardRelations.ts` 同名消歧（字段名类型线索 > 同类型 > 非未分类 > 字段完整度 > 更新更晚 > 编号，括号 `名称（类型）` 参与消歧）并让 `relationTargetsForField`/`buildCardRelations` 同口径，新增 `findMentionTargets`/`buildCardFieldLinks`/`findMentioningCards`；`CardDetailModal.vue` 「文中提及」与反向提及跳转；`CardEditorModal.vue` 每字段「关联」跨类型搜索选择器（同名写 `标题（类型）`）；`Icon.vue` 新增 `link` 图标；不改数据库 schema（全局库 v1 / 局部库 v3）、书稿目录模板、卡片 JSON 字段与 17 条快捷键；存储层测试 16/16、端到端全部阶段（含步骤 28，0 页面错误）、打包冒烟 5 步与 `npm run check:repo` 通过；V1.13.0 安装版与绿色便携版已发布公开 Gitee 发行版 `v1.13.0`；**V1.14.0 按 ADR-0016 完成四主题写作区光标可见性与界面细节打磨**：`src/style.css` 四主题新增 `--caret`（ember `#ffd98a`、ink `#ffe0a6`、parchment `#7a2a0e`、mist `#1b405a`，对编辑区底色对比度 13.9/14.6/9.2/9.0）、`--cursor-writer`（22×30 双描边 I-beam SVG data URI，热点 `11 15`，`, text` 兜底）与 `--text-placeholder`，提亮浅色 `--text-faint`/`--text-muted`；全局 `input, textarea` 与 `EditorPane.vue` `.editor-paper`/`.ProseMirror`/`.source-input`/`.outline-input`/`.chapter-title-input` 统一显式 `caret-color` 与自定义文本指针；`input:focus::placeholder`/`textarea:focus::placeholder` 与 `.ProseMirror:focus p.pm-empty::before` 聚焦隐藏占位、失焦恢复；`::selection` 增 `color: var(--text-strong)`；`WriterView.vue`/`ShelfView.vue`/`CommandPalette.vue`/`AiTemplateModal.vue` 占位统一改用新令牌；不改数据库 schema（全局库 v1 / 局部库 v3）、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键；存储层测试 16/16、端到端全部阶段（新增步骤 29：四主题×四种写作模式与章节名光标对比度、自定义指针、空章占位聚焦隐藏/失焦可见与占位对比度，0 页面错误）、打包冒烟 5 步与 `npm run check:repo` 通过；`Wenhuo-Setup-1.14.0.exe`（95,843,517 B，SHA-256 `2e3abd13d40a1aef606f8c2cf69356585221a110bad536d6712fb42d2f0e2bb6`）与 `Wenhuo-1.14.0-Portable.7z`（78,804,991 B，SHA-256 `190e425c998f1d9b488291e1144dc5ffdef63012c1a814dc1a05876be9f0462e`）发布到 Gitee 发行版 `v1.14.0`（上传前清理最早 `v1.8.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`；**V1.14.1 按 ADR-0017 撤回自定义 SVG 鼠标指针并恢复系统标准文本指针**：作者反馈 `--cursor-writer` 又大又丑、始终悬在写作区，已删除四主题四段 data URI SVG 令牌，`src/style.css` 全局文本输入与 `EditorPane.vue` `.editor-paper`/`.ProseMirror`/`.chapter-title-input`/`.source-input`/`.outline-input`/`.volume-outline-input` 统一恢复 `cursor: text`；保留 `--caret`（对比度 13.9/14.6/9.2/9.0）、`--text-placeholder`、聚焦隐藏占位、`::selection` 文字色与浅色 `--text-faint`/`--text-muted` 提亮；步骤 29 指针断言改为 `cursor === 'text'`；`tests/e2e.cjs`/`tests/smoke-packaged.cjs` 版本断言改 1.14.1；不改数据库 schema（全局库 v1 / 局部库 v3）、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键；存储层 16/16、端到端全部阶段（0 页面错误）、打包冒烟 5 步与 `npm run check:repo` 通过；`Wenhuo-Setup-1.14.1.exe`（95,843,164 B，SHA-256 `daa2d914532339672fe676ebd2f55bff2e02e77a00edf5ca2853aa7c1073a733`）与 `Wenhuo-1.14.1-Portable.7z`（80,840,002 B，SHA-256 `539bcf9394378c1f0e4e94404989e1847daf1a0f0d0e41d24b9c960fa5a79e57`）已发布 Gitee 发行版 `v1.14.1`（上传前清理最早 `v1.9.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`；**V1.14.2 按 ADR-0018 改为四主题 16×24 标准比例高对比文本指针**：作者反馈系统 `cursor: text` 移入写作区先发白透明、过一会儿才变黑且暗色主题偏暗，经查为 Windows/Chromium 单色 I-beam 蒙版在 GPU MPO 下被错误合成的已知缺陷；四主题新增 `--cursor-text`（16×24，3.2px 反差细边 + 1.4px 芯线，热点 `8 12`，`, text` 兜底；ember `#fff1d6`/`#0a0705`、ink `#f3f0e8`/`#07090b`、parchment `#1f140c`/`#fffaf0`、mist `#101820`/`#ffffff`），全局文本输入与 `EditorPane.vue` 纸页/ProseMirror/章节名/源码/章纲/卷纲统一 `cursor: var(--cursor-text, text)`；保留 `--caret`（9.0–14.6）、`--text-placeholder`、聚焦隐藏、`::selection` 与浅色提亮；步骤 29 断言指针 16×24、热点 8 12、主题深浅配色与 `text` 兜底；`tests/e2e.cjs`/`tests/smoke-packaged.cjs` 版本断言 1.14.2；不改数据库 schema（全局库 v1 / 局部库 v3）、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键；存储 16/16、端到端全部阶段（0 页面错误）、打包冒烟 5 步与 `npm run check:repo` 通过；`Wenhuo-Setup-1.14.2.exe`（95,843,255 B，SHA-256 `e81f3663a8b6dd522636bfa60619bfe4dd07b1561cbae4dfd90aaaf51944620c`）与 `Wenhuo-1.14.2-Portable.7z`（80,840,756 B，SHA-256 `5631907e0e391aac4ebcb4a8a6ce4b61627293436632a10f37dd5de4c4ce6ce1`）已发布 Gitee 发行版 `v1.14.2`（上传前清理最早 `v1.10.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`；**V1.15.0 按 ADR-0019 新增本机写作统计台账（REQ-074 / FEAT-061）**：新增 `electron/services/stats.cjs`（`WritingStatsStore`，本机 `<userData>/writing-stats.json`，`{version:1,knownTotal,daily}`，原子写盘、清洗、保留 3660 天、损坏重建，方法 `reconcileTotal/addWords/addSeconds/seedDayIfEmpty/getDay/getDailyList/localDateKey`）；`bookStore.cjs` 新增 `getActiveWordTotal()`（`chapters JOIN volumes WHERE c.deleted_at IS NULL AND v.deleted_at IS NULL` 的 `word_count` 合计）与 `getStatsSummary()`；`library.cjs` 新增 `getWritingStats()`（遍历 `book_registry` 可用书稿，当前缓存读内存、其它书稿按 `.meta/book.sqlite` 指纹复用 `_statsSummaryCache` 并临时打开后立即关闭；总字数与 `knownTotal` 差值计入今日 `daily[today].words` 可正可负，首次只建基线）、`addWritingSeconds()`（单次上限 21600、每日 86400、忽略非法值）、`seedLegacyWritingWords()`；`main.cjs` 新增 `app:bootstrap.stats`、IPC `stats:get`/`stats:addSeconds`/`stats:seedLegacyWords` 与同步 `stats:addSecondsSync`；`preload.cjs`/`env.d.ts`/`api.ts` 同步；`stores/app.ts` 新增 `writingStats`/`todayWords`/`todaySeconds`、`refreshWritingStats()`（序号防旧覆盖）、`noteWritingActivity()`（相邻输入 ≤60 秒累计、>60 秒空闲重算、约 5 秒批量落盘）、`flushWritingTime()/flushWritingTimeSync()`、启动 `adoptBootstrapStats()` 一次性迁入旧 `wenhuo:daily-words` 今日数据并清理旧键；保存、删章/删卷、回收站删除/恢复、删书稿、外部删夹、复制、导入、快照回滚后刷新统计；新增 `WritingStatsModal.vue`（三概览卡、每日记录、各书稿当前字数、口径说明），书架顶栏 `open-writing-stats-shelf` 与底栏 `.daily-goal` 按钮 `open-writing-stats` 双入口，底栏与弹窗负值 `--danger`；`format.ts` 新增 `formatSignedNumber/formatDuration/formatStatsDate`；不改数据库 schema（全局库 v1 / 局部库 v3）、书稿目录模板、Markdown/大纲格式、卡片 JSON 与 17 条快捷键；统计只存本机、不进入书稿目录/sqlite/备份/完整数据迁移包/导出包；存储层 17/17、端到端全部阶段（因构建环境 Windows 锁屏剪贴板不可用，用仅跳过系统剪贴板断言的临时副本运行，含步骤 30，0 页面错误）、打包产物冒烟前 4 步（含打包版 `stats:get` 断言，第 5 步剪贴板断言受锁屏限制未过）与 `npm run check:repo` 通过；`Wenhuo-Setup-1.15.0.exe`（95,849,595 B，SHA-256 `86b03a3faec6a51550ae7ebd4ebeabc2909f77d51816763e8a0e0b66abda8b88`）与 `Wenhuo-1.15.0-Portable.7z`（80,846,974 B，SHA-256 `accefbb7c5fdf32ec3c2ade75f52ea26cc44565d06c22d5564fef6ee1f392f5b`）发布到 Gitee 发行版 `v1.15.0`（上传前清理最早 `v1.11.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`；**V1.15.1 按 ADR-0020 修复字数变化不跟手（REQ-038/REQ-074、FEAT-018/FEAT-061）**：`src/utils/wordCount.ts` 拆出并导出 `countPlainWords`（`countWords` 复用）；`EditorPane.vue` ProseMirror `dispatchTransaction` 在 `docChanged && !suppressEditorUpdate` 时用 `next.doc.textBetween(0, next.doc.content.size, '\n', '\n')` 纯文本当场计数写入 `pendingDocWordCount` 并调用 `store.updateLiveWordCount(wc)`，80ms 后 `commitPendingDoc` 复用该值 `queueSave(md, wc)` 不再重复扫描；`stores/app.ts` 新增 `adjustStatsForWordDelta`/`updateLiveWordCount`，按当前章字数差量同步 `currentWordCount` 与 `writingStats` 的 `totalWords`/`todayWords`/当日 `daily` 行/当前书稿 `books` 行，`queueSave` 即时联动，`applyWritingStats` 合并 `liveWordDelta` 防保存刷新闪回，`flushSave` 仅在 `currentWordCount === wc` 时回填 `res.wordCount`（落盘期间继续输入不被旧值覆盖）；`WritingStatsModal.vue` 直接读 store 同帧响应；不改数据库 schema（全局库 v1 / 局部库 v3）、书稿目录模板、Markdown/大纲格式、卡片 JSON、17 条快捷键与离线零 AI 约束；存储层 17/17、端到端原版全部阶段 `ALL PASSED`（步骤 30 新增 500ms 内底栏四栏同增、退格 4 次即时减 4、落盘后与 `stats:get` 一致断言，0 页面错误）、打包冒烟 5/5 与 `npm run check:repo` 通过；`Wenhuo-Setup-1.15.1.exe`（95,849,523 B，SHA-256 `c82e172673c3b7fdeda4e64e063a4df8070ec951e5d7a86be4be482612b86b20`）与 `Wenhuo-1.15.1-Portable.7z`（80,846,600 B，SHA-256 `89aae6f7eb6f4dfe2fc2939c73982f719f495cec1ba2b6e70a98987cc836b44c`）发布到 Gitee 发行版 `v1.15.1`（上传前清理最早 `v1.12.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer` |
| 技术栈 | Electron 37 + Vue 3 + Vite 7 + TypeScript + Pinia + ProseMirror + sql.js + adm-zip |
| 下一步待做功能编号 | **无未完成功能编号**（FEAT-001 → FEAT-061 全部已完成）。若新增功能，先新增 ADR（如涉及红线），再从 **FEAT-062** 起登记到 `11_功能清单.md` 与 `12_版本路线图.md`，并从 **REQ-075** 起在 `10_需求规格说明书.md` 登记需求 |
| 待办事项 | 见 `KNOWN_ISSUES.md` 的 KI-001 → KI-026（非阻断项：高刷物理屏实测报告、打包 exe 完整端到端、代码签名等；KI-004 主包 >500 kB 已由 V1.9.0 分包消除；KI-007 已由 v1→v2 与 v1/v2→v3 迁移测试关闭，KI-020 旧今日进度口径已由 V1.15.0 写作统计关闭，KI-016 为章纲功能边界，KI-017 为设定卡片与图谱功能边界，KI-018 为卷纲功能边界，KI-019 为命令面板/排版速调/大纲模板功能边界，KI-021 为 AI 书稿模板包保真与格式边界，KI-022 为 V1.11.0 重名编号与外部删除容错功能边界（失配自愈部分已由 V1.12.0 解决），KI-023 为 V1.12.0 不常驻监听与损坏库不自动修复等功能边界，KI-024 为 V1.13.0 进程内缓存、文中提及不进图谱与无正文高亮等功能边界，KI-025 为 V1.14.0–V1.14.2 写作光标纯 CSS 预设、主题 16×24 文本指针规避系统单色 I-beam 瞬时发白、不做全界面 WCAG 审计边界，KI-026 为 V1.15.0 写作统计本机台账/不按书稿分日/无图表与报表/无手工补录/时长只计输入活动边界；KI-012 状态更新至 V1.15.1 发行版） |
| 已知阻塞项 | 无 |

## 5. 关键命令速查

```powershell
Set-Location -LiteralPath '<项目目录>'
npm test                       # 存储层测试 tests\storage.test.cjs（17 项）
npx vite build                 # 构建渲染层到 dist/
node tests\e2e.cjs             # Electron 端到端冒烟（全部阶段，隔离 .e2e/）
npm run dev                    # 开发模式（Vite + Electron）
npm run icon                   # 由 build\icon.svg 生成 build\icon.png 与 build\icon.ico
npm run build                  # 免安装目录版 → release\win-unpacked\文火.exe
node tests\smoke-packaged.cjs  # 打包产物冒烟（5 步）
npm run dist                   # NSIS 安装包 → release\Wenhuo-Setup-1.15.1.exe（build\installer.nsh 自定义目录页：完整「浏览...」按钮、即时显示并追加 wenhuo-writer 子目录）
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
| 书稿删除失效容错、登记失配自愈、重名自动编号与建书回滚 | `electron/services/library.cjs`（`duplicateOrdinalSuffix`/`uniqueFolderPath`/`getRegistryEntry`/`_isBookRegistrationUsable`/`pruneStaleRegistry`/`reconcileRegistry`/`_rekeyRegistration`/`_dropRegistrationRow`/`forgetBook`/`_fallbackSummary`/`readBookInfoIdFromFolder`/`sanitizeFileName`）、`electron/main.cjs`（`confirmDeleteBook`）、`src/components/ShelfView.vue`（聚焦刷新/删除提示）、`src/api.ts`（`deleteBook`）、`src/stores/app.ts`（`openBookById`/`refreshBooks`）、`src/components/BookCard.vue`/`BookRow.vue`/`src/style.css`（`broken` 占位） | ADR-0013、ADR-0014、10 REQ-013/REQ-070/REQ-071、21、22 §9、30 |
| 开新书与目录模板 | `src/components/NewBookModal.vue`、`electron/services/bookStore.cjs`、`library.cjs` | 21、ADR-0006 |
| 目录树、拖拽、回收站 | `src/components/SidebarTree.vue`、`MoveChapterModal.vue`、`MoveVolumeModal.vue` | 10 §4、22 §7 |
| 编辑器、章节头、Markdown 往返、字数 | `src/components/EditorPane.vue`、`src/utils/wordCount.ts`、`electron/services/text.cjs` | ADR-0003、20 §4–5、22 §7 |
| 章纲（每章独立大纲）与大纲导出 | `electron/services/bookStore.cjs`（`readOutline/saveOutline/_outlineRelFor`）、`db.cjs`（v2 `chapter_outlines`）、`library.cjs`（`buildExport content:'outline'`）、`EditorPane.vue`（outline 视图）、`WriterView.vue`、`SidebarTree.vue`、`ExportModal.vue`、`stores/app.ts` | ADR-0007、10 §10 REQ-064、21、22 §6、30 §3、31 |
| 卷纲（每卷独立大纲）与卷纲/章纲合并导出 | `electron/services/bookStore.cjs`（`readVolumeOutline/saveVolumeOutline/_volumeOutlineRelFor/_ensureVolumeOutlineRow`、复制卷与彻底删除联动）、`db.cjs`（v3 `volume_outlines`）、`library.cjs`（`readVolumeOutline/saveVolumeOutline`、`buildExport content:'outline'` 合并卷纲）、`main.cjs`/`preload.cjs`（`volumes:readOutline/saveOutline`、`volume:outline-save-sync`）、`src/api.ts`、`stores/app.ts`（`volumeOutline*` 状态、`openVolumeOutline`、`flushVolumeOutlineSave`）、`EditorPane.vue`（volume-outline 视图与卷名编辑）、`WriterView.vue`（第 4 视图分段）、`SidebarTree.vue`（`.row-outline-btn` 与「写本卷卷纲」）、`ExportModal.vue` | ADR-0009、10 §10 REQ-066、21、22 §6、30 §3、31 |
| 写作台顺手工具（命令面板、Aa 排版速调、F1 帮助、大纲模板复制粘贴、空状态开写） | `src/components/CommandPalette.vue`、`QuickStylePopover.vue`、`ShortcutsHelp.vue`、`WriterView.vue`（顶栏入口与动作映射）、`EditorPane.vue`（`.outline-io` 与空状态按钮）、`shortcuts.ts`、`electron/main.cjs`（`clipboard:writeText/readText`）、`src/api.ts`（`writeClipboardText/readClipboardText`） | ADR-0010、10 §10 REQ-067、20 §4.5、22 §7、30 §3、31 §1 |
| 自动保存、关窗保存与输入性能 | `src/stores/app.ts`（`queueSave/flushSave`、`liveWordDelta`、`pendingWordCount`、`dailyGoal`）、`src/components/EditorPane.vue`（`pendingDoc` 80ms 节流、`commitPendingDoc`、`.daily-goal`）、`src/utils/editorBridge.ts`、`WriterView.vue`（`onBeforeUnload` 冲刷）、`vite.config.ts`（`manualChunks`）、`electron/main.cjs`、`bookStore.cjs` | 20 §4–5、ADR-0011 |
| 写作统计与即时字数联动（每日净写字数、每日写作时长、全部书稿当前总字数与按日历史；V1.15.1 输入/退格/粘贴当帧同步四栏与弹窗） | `electron/services/stats.cjs`、`electron/services/bookStore.cjs`（`getActiveWordTotal`/`getStatsSummary`）、`electron/services/library.cjs`（`getWritingStats`/`_readStatsSummary`/`_statsSummaryCache`/`addWritingSeconds`/`seedLegacyWritingWords`）、`electron/main.cjs`（`stats:get/addSeconds/seedLegacyWords/addSecondsSync`）、`electron/preload.cjs`、`src/api.ts`、`src/stores/app.ts`（`writingStats`/`todayWords`/`todaySeconds`/`noteWritingActivity`/`refreshWritingStats`/`flushWritingTime`/`flushWritingTimeSync`/`adoptBootstrapStats`/`adjustStatsForWordDelta`/`updateLiveWordCount`）、`src/utils/wordCount.ts`（`countPlainWords`/`countWords`）、`src/components/WritingStatsModal.vue`、`EditorPane.vue`（`docChanged` 纯文本即时计数与 `pendingDocWordCount`、`.daily-goal` `open-writing-stats`）、`ShelfView.vue`（`open-writing-stats-shelf`）、`src/utils/format.ts`、`tests/storage.test.cjs`（第 17 项）、`tests/e2e.cjs`（步骤 30） | ADR-0019、ADR-0020、10 REQ-038/REQ-074、20 §4.10、21（`<userData>/writing-stats.json`）、22、23、30、31 |
| AI 书稿模板包（导出模板 ZIP、复制提示词、导入 ZIP/文件夹/粘贴文本包） | `electron/templates/ai-book/`、`electron/services/aiTemplate.cjs`、`library.cjs`（`exportAiTemplate`/`importAiTemplate`）、`bookStore.cjs`（`createFromProject`）、`electron/main.cjs`（`aiTemplate:*`）、`src/api.ts`、`ShelfView.vue`、`AiTemplateModal.vue` | ADR-0012、10 REQ-069、20 §4.7、21、22、30、31 |
| 快照、检索替换 | `SnapshotModal.vue`、`ReplaceModal.vue`、`bookStore.cjs`、`library.cjs` | 10 §5、31 |
| 设定卡片体系、固定模板、跨类型关联与关系图谱 | `electron/services/cards.cjs`、`library.cjs`（`listCardTypes`/`saveCardTypes`/`saveCards`/`parseCardTemplate`/`loadBookAux`/`_cardsCache`）、`AuxPanel.vue`、`CardEditorModal.vue`（跨类型「关联」选择器）、`TypeManagerModal.vue`、`CardDetailModal.vue`（直接关联/文中提及/反向提及）、`RelationGraph.vue`、`RelationGraphModal.vue`、`src/utils/cardRelations.ts`、`src/utils/cardTemplates.ts` | ADR-0008、ADR-0015、10 REQ-065/REQ-072、21（`_types.json`）、22 §6–7、30 §3 |
| 打开书稿流畅度、辅助数据后台加载与缓存 | `src/stores/app.ts`（`openBookById`/`loadAuxData`/`ensureAuxLoaded`/`auxLoading`/`auxLoadError`/序防串书）、`src/api.ts`（`loadBookAux`）、`electron/main.cjs`（`books:aux`）、`electron/services/library.cjs`（`loadBookAux`/`_readCardsFromDir`/`_cardsCache`/`_verifyCache`/`_readInfoIdForRegistry`）、`electron/services/bookStore.cjs`（`getInfoId`/`_coverCache`）、`AuxPanel.vue`（载入态、`content-visibility`） | ADR-0015、10 REQ-072、20 §4.8、22 §7、30 常见问题 |
| 写作区高对比文本光标、主题标准形文本指针、占位文字与选区可见性 | `src/style.css`（四主题 `--caret`/`--cursor-text`/`--text-placeholder`、全局 `input, textarea` 光标与 `cursor: var(--cursor-text, text)`、`::selection`）、`src/components/EditorPane.vue`（`.editor-paper`/`.ProseMirror`/`.chapter-title-input`/`.source-input`/`.outline-input`/`.volume-outline-input` 的 `caret-color` 与 `cursor: var(--cursor-text, text)` 及空章占位聚焦隐藏）、`WriterView.vue`/`ShelfView.vue`/`CommandPalette.vue`/`AiTemplateModal.vue`（占位色统一与聚焦隐藏）、`tests/e2e.cjs`（步骤 29 对比度、指针 16×24/热点/主题配色与占位断言） | ADR-0016、ADR-0017、ADR-0018、10 REQ-073、20 §4.9、22 §1/§2.5/§7–§9、30、31 |
| 辅助面板（设定/灵感）、导出、备份、数据迁移 | `AuxPanel.vue`、`ExportModal.vue`、`DataTransferModal.vue`、`text.cjs`、`library.cjs`（`buildExport`：整书/按卷/按章 × MD/TXT/HTML/EPUB 3；`exportAllData`/`importAllData`：完整数据 ZIP/文件夹） | 10 §9（REQ-061/062）、20 §4.1、22 §7、31 |
| 主题、排版、快捷键、每日目标 | `src/style.css`（四主题令牌）、`src/App.vue`、`src/utils/shortcuts.ts`、`SettingsModal.vue`（字体与排版分组含 `dailyGoal` 滑杆）、`electron/services/library.cjs`（`_normalizeSettings`） | 22、31 §1、ADR-0011 |
| 品牌标识与图标 | `src/components/BrandMark.vue`、`build/icon.svg`、`scripts/build-icon.cjs` | 22、23 §5 |
| 发布、打包瘦身与仓库清洁 | `README.md`、`docs/assets/readme/`、`scripts/after-pack.cjs`、`scripts/check-repo-clean.cjs`、`build/installer.nsh`、`package.json`（`build` 与 `check:repo`） | 23 §5、`KNOWN_ISSUES.md` KI-012 |
| 数据库 DDL 与迁移 | `electron/services/db.cjs` | 21（修改须走 ADR 流程） |
| 离线拦截与安全 | `electron/main.cjs`、`electron/preload.cjs` | 20 §7、ADR-0002 |

## 7. 已知环境事实

- 开发机为 Windows，PowerShell；无 cargo/rustc；Node v22.23.2、npm 10.9.8；Git 优先使用系统 `git`，没有时可设置环境变量 `GIT_EXE` 指向便携 MinGit。
- 项目源码仓库：`https://gitee.com/azs_A/wenhuo-writer`（公开，`master` 分支）；仓库只允许出现软件源码、文档与虚构演示素材，不得提交任何用户书稿/数据库/设置/备份/安装包。
- `.e2e/` 为测试隔离产物（运行 `node tests\e2e.cjs` 会重建），不属于交付数据；用户真实数据在 `%APPDATA%\wenhuo-writer` 与 `文档\文火书稿`。
- 主题键：`ember`（默认炉火）、`parchment`（暖纸，旧键 `paper` 自动迁移）、`ink`（玄墨）、`mist`（雾白）。
- 章纲、卷纲与局部库：每本 `book.sqlite` 当前 `BOOK_SCHEMA_VERSION=3`（全局 `library.sqlite` 仍为 1）；`chapter_outlines` 与 `volume_outlines` 只存 `id / word_count / updated_at`，章纲正文永远是 `05_章纲/第NN卷/第NNNN章.md`、卷纲正文永远是 `05_章纲/第NN卷/_卷纲.md` 独立 `.md`；改 `21_数据结构与文件规范.md` 与 schema 必须新增 ADR、迁移与旧库升级测试（v1→v3、v2→v3 均已在存储测试覆盖）。
- 设定卡片与类型：`02_设定资料/_types.json` 为 `{ version:1, types:[{name,fields,order}] }`（ADR-0008）；单张卡片 JSON 为 `{ id, kind, title, fields:[{key,value}], order, createdAt, updatedAt }`，`kind`「未分类」保留；保存未知类型自动登记，删除类型时卡片迁移到「未分类」；前端通过 IPC 写卡片前必须 JSON 深拷贝，不能直接传 Vue 响应式 Proxy。
- 设置与写作统计：`AppSettings` 的 `dailyGoal`（默认 2000，主进程规范 0–20000，0 关闭目标）与既有设置同存 `library.sqlite` 的 `app_settings`（不改 schema）；V1.15.0 起今日净写字数、每日写作时长、全部书稿总字数与按日历史存本机 `<userData>/writing-stats.json`（`{version:1,knownTotal,daily}`，最多 3660 天），进程退出/重启后保留，不进书稿目录/sqlite/备份/完整数据包；旧 `localStorage` 键 `wenhuo:daily-words` 仅首次启动把今日数字一次性迁入后清理，不再作为事实源。
- 文档元信息：`docs/INDEX.md` 提供全部文档的一句话摘要、状态与行数。
- 重名编号与失效登记：同一目录同名书稿文件夹依次为 `原名`、`原名002`、`原名003`…（空书名 `未命名书稿`、`未命名书稿002`…），历史 ` (2)` 旧目录不改名；`book_registry` 行以 `book.sqlite` 存在为可用判据，失效登记由 `pruneStaleRegistry` 自愈清理并只写全局库。