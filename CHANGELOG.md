# CHANGELOG.md

本文件记录所有对文火项目有影响的变更。格式参考 Keep a Changelog；版本号遵循语义化版本。

## [1.13.0] — 2026-12-22

打开书稿流畅度升级与设定卡片跨类型关联跳转。按 ADR-0015 实施；不改数据库 schema（全局库 v1、局部库 v3 不变）、书稿目录模板、卡片 JSON 字段与快捷键，不新增任何联网或 AI 能力。

### 新增

- **打开书稿分层加载**：`stores/app.ts` `openBookById` 只等待 `books:open` 与当前章正文/章纲即进入写作页，不再等设定/灵感全量扫描；新增 `loadAuxData`/`ensureAuxLoaded`、`auxLoading`/`auxLoadError` 与 `bookOpenSeq`/`auxLoadSeq` 防串书；主进程新增 `books:aux` IPC（`library.loadBookAux` 一次返回 `{cards, cardTypes, inspirations}`），`api.ts` 新增 `BookAuxData` 与 `loadBookAux`；`AuxPanel.vue` 显示「正在载入设定卡片与灵感…」、失败提示与「重新载入」按钮，新建/编辑/图谱前兜底等待辅助数据，失败时阻止覆盖。
- **文件指纹缓存**：`library.cjs` 新增 `_cardsCache`（`_readCardsFromDir` 按每个卡片文件 `mtimeMs/size/ctimeMs` 复用解析结果，保存/删除卡片时 `_forgetCardCacheFile` 清理）、`_verifyCache`（按 `.meta/book.sqlite` 指纹复用 `book_info.id` 校验结果，删除/重绑/清理登记与关闭书稿时失效）；`listCardTypes` 复用卡片缓存不再二次扫描；`bookStore.cjs` 新增 `getInfoId` 只查 `book_info.id`，`_coverDataUrl` 按封面文件指纹缓存 base64；`openBook` 与 `reconcileRegistry` 各自合并为单次 `_persistGlobal`。
- **设定跨类型关联消歧**：重写 `cardRelations.ts`：同名多张不再直接断线，按「字段名类型线索（如对位妖族→妖族境界）> 同类型 > 非未分类 > 字段更完整 > 更新更晚 > 编号」取确定性主目标；字段值「名称（类型）」的括号文字作为类型线索参与消歧；`relationTargetsForField` 与 `buildCardRelations` 共用同一解析器；新增 `buildCardFieldLinks`/`findMentionTargets`/`findMentioningCards`，长文本字段提到已有卡片标题（长标题优先、≥2 字、每字段最多 6 个）生成「文中提及」，反向提及最多 24 张。
- **详情与编辑跳转**：`CardDetailModal.vue` 一次预计算每字段 `{targets, mentions}`，直接关联芯片之外显示「文中提及」虚线芯片与「正文中被以下卡片提及（N）」跳转列表；`CardEditorModal.vue` 每个字段行新增 `.field-link-btn`「关联」按钮，展开 `.field-picker` 可搜索、按类型排序并跨类型挑选已有卡片追加标题，同名多张时写入 `标题（类型）`；`Icon.vue` 新增 `link` 图标。
- **视觉与规范**：`AuxPanel.vue` `.setting-card` 增加 `content-visibility:auto; contain-intrinsic-size:auto 112px` 跳过视口外卡片布局绘制；新增 ADR-0015、REQ-072、FEAT-059、KI-024 与 DOC-CONFLICT-025；`00` 关联同步、`01` 升 1.9 新增 TERM-48/TERM-49；同步 10/11/12/20/22/23/30、README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX，重渲染 V1.13.0 下载卡片。

### 优化

- **打开书稿与设定页性能**：实测用户含 303 张设定卡片的书稿，旧 `listCards` 首次约 113–148 ms、`listCardTypes` 再耗约 117 ms 且全压在前端切写作页之前；优化后 `listCards` 首次约 148 ms、后续约 5.6–7.3 ms，`listCardTypes` 约 7.2–9.8 ms，`openBook` 冷/热解析约 7–9 ms；卡片/类型/灵感后台单次读取，写正文不再被设定扫描阻塞。
- **真实书稿关联质量**：303 张卡片（250 个唯一标题、约 36 组同名跨类型/未分类重复）生成关系边由旧算法 9 条提升为 94 条，未解析 `[[引用]]` 为 0；`人族境界/渡厄境` 等字段正确指向 `妖族境界/妖神境`，事件简介可跳转提及的人物与地点。

### 修复

- **不同设定类型互相关联却无跳转按钮**：修复旧规则「同名多张一律不连线」导致大量跨类型对应卡片无字段芯片、图谱边和跳转入口的问题；统一 `relationTargetsForField` 与 `buildCardRelations` 口径差异；补齐括号类型提示、跨类型关联选择器、文中提及与反向提及跳转入口。
- **打开设定多的书稿先卡一下**：修复 `openBookById` 切页前等待全量卡片/类型读取、`listCardTypes` 重复整目录扫描、`getBook` 构造整份状态含封面 base64、`openBook` 两次写全局库等阻塞点；同时补充辅助数据加载失败重试，避免加载失败后编辑覆盖空数据。

### 验证

- `node --test tests\storage.test.cjs` 16/16 通过（新增第 16 项：卡片缓存、外部改动/删除感知、`loadBookAux`、登记校验缓存指纹失效与重绑、`getInfoId`）；`node tests/e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误；新增步骤 28：设定跨类型消歧跳转、文中提及跳转、跨类型关联选择器与 `books:aux`）；`npx vite build` 成功（156 modules，`index 255.99 kB / gzip 81.09 kB`、`editor 226.88 kB`、`vue 78.89 kB`、`vendor 102.08 kB`、CSS 133.60 kB，无 >500 kB 告警）；`node tests/smoke-packaged.cjs` 5 步 `ALL PASSED`（版本断言 1.13.0）。
- **版本与产物**：`package.json` / `package-lock.json` 升至 `1.13.0`；`Wenhuo-Setup-1.13.0.exe`、`Wenhuo-1.13.0-Portable.7z` 与 `release\win-unpacked` 体积/SHA-256 见 README 与 `PROGRESS.md`；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.13.0` 双附件上传（上传前清理最早 `v1.7.0` 发行版二进制附件释放配额，直链下载复核 SHA-256 一致），并同步发布 GitHub 公开镜像 `keziea/wenhuo-writer` 与 `v1.13.0` 发行版双附件（API digest 与本地 SHA-256 一致）。

## [1.12.0] — 2026-12-21

书稿登记编号失配自愈、删除无条件兜底与建书链路全面加固。按 ADR-0014 实施；不改数据库 schema（全局库 v1、局部库 v3 不变）、书稿文件格式与快捷键，不新增任何联网或 AI 能力。

### 新增

- **登记编号失配自愈**：`library.cjs` 新增 `readBookInfoIdFromFolder`、`pathKey`、`reconcileRegistry`（`pruneStaleRegistry` 保留为别名）：逐行校验 `book_registry`——文件夹或 `.meta/book.sqlite` 不存在时 `_dropRegistrationRow` 清理登记、关闭缓存并清掉相关 `lastOpenedBookId`；库可读时读取 `book_info.id`，与登记 `book_id` 不一致时 `_rekeyRegistration` 清理同路径/同编号冲突登记后按内部编号重建登记并同步 `lastOpenedBookId`（解决用户真实机器上「书架卡片 id 取内部编号、注册表却存旧编号导致删除报『书稿不在书库中』」的根因）；元数据损坏或缺少 `book_info` 时保留登记并由 `listBooks` 返回 `broken:true`、`brokenReason` 的 `_fallbackSummary` 占位卡；末尾清理孤儿 `lastOpenedBookId`。`listBooks`/`createBook`/`importBookFolder`/`importAllData`/`importAiTemplate`/`exportAllData`/`runAutoBackup` 均接入自愈；`getBook` 发现内部编号失配时关闭连接、重绑登记并抛 `code='BOOK_ID_REKEYED'`。
- **`forgetBook` 与删除兜底**：`library.cjs` 新增 `forgetBook(bookId, folderPath)` 按书稿编号与文件夹路径删除全部关联登记、关闭内存缓存、清「上次打开」，登记不存在也不抛错；`unregisterBook` 改为调用它；`_register` 在同路径残留其他编号旧登记时关闭旧缓存并替换删除，不再撞 `folder_path UNIQUE`。`main.cjs` 重写 `confirmDeleteBook(bookId)`：先取初始登记再 `reconcileRegistry`；无文件夹路径的幽灵卡直接 `forgetBook` 返回 `{deleted:true, missing:true, orphan:true}`；文件夹不存在弹「移除失效书稿记录」确认（取消 / 从书架移除，`response===1`）后 `forgetBook` 返回 missing；文件夹存在时 `getBook` 取标题失败则用文件夹名兜底，确认后 `shell.trashItem`（失败但目录已消失按缺失清理；回收站不可用则二次弹窗「永久删除书稿文件夹」确认后 `fs.rmSync(folderPath,{recursive:true,force:true})`，返回 `{deleted:true, permanent:true, incomplete}`）；成功路径统一 `forgetBook`。不论外部文件夹存在与否，点删除都能删掉。
- **新建书稿链路加固**：`sanitizeFileName` 对 Windows 保留设备名 `CON/PRN/AUX/NUL/COM1-9/LPT1-9`（含带扩展名写法）末尾追加 `_` 并二次去除尾部点空格；`createBook` 前置自愈、父目录为文件时报「保存路径不是文件夹」、`fs.mkdirSync` 失败包装中文错误，从 `BookStore.create` 到 `openBook` 全程 try/catch 失败回滚（关闭缓存、删除登记、清上次打开、删除本次新建文件夹），不留占名半成品；`importBookFolder`、`importAiTemplate` 统一改用 `_register` 登记。
- **前端与视觉**：`api.ts` `BookSummary` 增 `broken?`/`brokenReason?`，`deleteBook` 返回类型增 `orphan?`/`permanent?`；`ShelfView.vue` 窗口重新聚焦 250ms 防抖自动刷新书架（弹窗/右键菜单打开时不刷），删除失败时也先 `refreshBooks()` 再提示，成功 toast 区分失效移除 / 永久删除 / 移入回收站，点击损坏卡片提示「这本书稿的元数据无法读取，请右键删除或从备份恢复」；`BookCard.vue`、`BookRow.vue` 对 `broken` 显示「无法读取」徽章与「右键可删除，或从备份恢复」提示；`style.css` 新增 `.badge.broken`（`--danger`/`--danger-soft`）。
- **规范与文档**：新增 `docs/L0_宪法/adr/ADR-0014-书稿登记失配自愈与删除兜底.md`；新增 REQ-071 / FEAT-058，扩写 REQ-013 删除验收；`10` 扩至 71 条需求、`11` 扩至 58 条功能、`12` 新增 V1.12 段；`00` 关联同步 V1.12.0，`01` 升 1.8 新增 TERM-46「登记编号失配」、TERM-47「损坏占位卡片」；`21` 升 1.10 同步保留设备名、`reconcileRegistry`/`forgetBook` 与失配重绑语义（DDL/schema 未变）；同步 20/22/23/30/31、README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX，重渲染 V1.12.0 下载卡片。

### 修复

- **外部删除书稿文件夹后软件内删除失败 / 删不掉 / 同目录建不了新书**：修复用户下载 V1.11.0 后仍复现的问题。根因是旧版本重建书稿时用新内部编号覆盖了登记或遗留孤儿 `lastOpenedBookId`，书架卡片按内部 `book_info.id` 删除时注册表按旧 `book_id` 查不到而抛「书稿不在书库中」；同时同路径旧登记残留在 `createBook` 登记时触发 `book_registry.folder_path UNIQUE` 冲突，造成原目录无法新建同名书稿并遗留半成品文件夹。现删除先自愈重绑、再按编号+路径无条件清理；建书前先自愈并用替换式登记，失败完整回滚，原目录可正常新建（有残留同名文件夹时自动编号 `002`/`003`…）。

### 验证

- `node --test tests\storage.test.cjs` 15/15 通过（新增第 15 项：登记 `book_id` 与 `book_info.id` 失配后 `listBooks` 重绑且 `lastOpenedBookId` 同步、`getBook` 自愈抛 `BOOK_ID_REKEYED`、`forgetBook` 对不存在登记不抛错、损坏 `book.sqlite` 返回 `broken:true` 占位卡、`CON`/`nul.txt` 保留名建夹为 `CON_`/`nul.txt_`、父目录为文件报「保存路径不是文件夹」、封面非法建书失败回滚后无残留且同名重试复用原名）；`node tests/e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误；版本断言 1.12.0；新增步骤 26 登记编号失配自愈：关闭应用后直接改写 `.e2e/userdata/library.sqlite` 将某书登记 `book_id` 改为 `b_legacy_mismatch_001` 并改 `lastOpenedBookId`，重启断言自愈改绑；步骤 27 外部删除后删除兜底：`rmSync` 删夹后右键删除弹「移除失效书稿记录」、提示「书稿文件夹已不存在，已从书架移除记录」、卡片消失、`books:list` 无残留）；`npx vite build` 成功（156 modules，`index 248.07 kB / gzip 78.60 kB`、`editor 226.88 kB`、`vue 78.89 kB`、`vendor 102.08 kB`、CSS 130.25 kB，无 >500 kB 告警）；`node tests/smoke-packaged.cjs` 5 步 `ALL PASSED`（版本断言 1.12.0）。
- **版本与产物**：`package.json` / `package-lock.json` 升至 `1.12.0`；`release\win-unpacked` 312,407,116 B（约 297.9 MB，24 个文件）；`Wenhuo-Setup-1.12.0.exe` 95,839,438 B（约 95.8 MB，SHA-256 `9a637f9bafdd81a58270c3c1c27c6d0acd17fe46b0e9c8bcfa9b5c0f8e3c6396`）；`Wenhuo-1.12.0-Portable.7z` 78,799,561 B（约 78.8 MB，顶层 `Wenhuo-1.12.0-Portable/`，24 个文件，SHA-256 `af5f5c5dc2c5eb2e32e4e95128898eb30a91043f5d518995ccf1ac6902272646`）；重渲染 V1.12.0 下载卡片；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.12.0` 双附件上传（上传前清理 `v1.6.0` 旧附件释放配额）。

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

## [1.4.3] — 2026-12-16

安装向导目录回归修复。修复 Windows NSIS 安装器在自选安装位置后未把 `wenhuo-writer` 子目录正确写入安装路径的问题；不改动应用数据、数据结构与界面。

### 修复

- **安装目录回调读取控件失败**：`build/installer.nsh` 原 `WenhuoDirectoryLeave` 通过 `GetWindowText` 读取目录页输入框（控件 1019），实际返回空串，导致 `SendMessage` 写入空路径、`StrCpy $INSTDIR` 把安装目录清空。新版在目录页 `Leave` 时直接检查并规范化 NSIS 已写入的 `$INSTDIR`，再通过 `WM_SETTEXT` 把完整路径同步回输入框，不再依赖读取控件文本。
- **路径规范化保留**：`WenhuoEnsureSubdir` 继续处理盘符根（`E:\` → `E:\wenhuo-writer`）、普通目录（`E:\Apps` → `E:\Apps\wenhuo-writer`）、末尾反斜杠、大小写不敏感与已在 `wenhuo-writer` 内不重复追加，并避免把 `wenhuo-writer-old` 误判为已包含子目录；electron-builder 自带 `instFilesPre` 继续兜底。

### 验证

- **真实图形安装向导实测**：启动 `Wenhuo-Setup-1.4.3.exe` 走完整安装流程，目录页填入临时父目录 `...\Temp\wh-real-test\Apps`，完成安装后文件落在 `...\Apps\wenhuo-writer`（含 `文火.exe`、`resources`、`locales`、`Uninstall 文火.exe`），桌面快捷方式 `文火.lnk` 与开始菜单 `文火.lnk` 正常创建；随后以 `/currentuser /S` 静默卸载，安装目录、快捷方式与开始菜单项均清理干净（临时测试目录已删除）。
- `node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.4.3）；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.4.3` 两个附件匿名直链 HTTP 200。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.4.3`；`Wenhuo-Setup-1.4.3.exe`（95,800,206 B，SHA-256 `e8209fbf2b05e95510f3f587917af02122f8962bab122f0aae3aa694138cd3d6`）、`Wenhuo-1.4.3-Portable.7z`（78,759,255 B，顶层 `Wenhuo-1.4.3-Portable/`，SHA-256 `957a3e155837a8ef2f400287e3efc8529d526fd14c1fd6b2a2d288d4e3369ba5`）；`release\win-unpacked` 目录版 312,177,086 B。
- **文档与素材**：重渲染 V1.4.3 下载卡片（`docs/assets/readme/download-setup.png`、`download-portable.png`）；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/22/23/30/31 版本与产物口径同步；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

## [1.4.2] — 2026-12-16

界面观感与动效流畅度升级。不改动数据结构、导出导入逻辑与快捷键，只围绕四套主题、书架、写作页、弹窗与提示条进行视觉与过渡打磨。

### 新增与优化

- **炉火主题重构**：`style.css` 调整暗色暖棕层级、正文文字对比与强调色亮度；正文区叠加顶部暖光与底部余烬微光，顶栏与侧栏采用暖调渐变与高光线。
- **四主题统一质感**：新增 `--panel-sheen` 顶栏光泽令牌，重调暖纸纸面阴影、玄墨/雾白编辑器底光；按钮新增主按钮高光、悬停轻抬与按下回弹。
- **书架**：顶栏加入渐隐分隔线与光泽，搜索框聚焦增加暖色光晕，底栏毛玻璃；书卡悬停抬升 4px、封面微缩放并加深投影，封面增加柔和反光层；列表行悬停轻移、小封面轻旋。
- **写作页**：章节头分隔线改为向右渐隐，目录与辅助面板统一暖调渐变底；目录选中章加入暖色渐变与内描边，设定卡/灵感卡悬停轻抬；状态栏改为毛玻璃；进入专注模式时正文轻微落定，退出按钮悬停抬升。
- **弹窗与提示条**：弹窗遮罩模糊提升至 6px 并加入模态顶部内高光与更柔的入场位移；底部提示条改为半透明毛玻璃并支持悬停轻抬。
- **动效**：新增 `--ease-lift` 缓动与书架/写作页柔和淡入；全部动效仍只使用 `transform / opacity`，并保留 `prefers-reduced-motion` 适配。
- **素材与文档**：重拍炉火、暖纸主题演示截图到 `docs/assets/readme/`；重渲染 V1.4.2 下载卡片；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/22/23/30/31 版本与产物口径同步；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

### 验证

- `npm run build:renderer` 成功；`node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.4.2）；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.4.2` 两个附件匿名直链 HTTP 200。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.4.2`；`Wenhuo-Setup-1.4.2.exe`（95,800,140 B，SHA-256 `71f4c20b17b2d2e8d46ddf75da0767c4f929bab2ce26a961b7105655ee3cb89e`）、`Wenhuo-1.4.2-Portable.7z`（78,759,484 B，顶层 `Wenhuo-1.4.2-Portable/`，SHA-256 `96b50b36601c05a6a9ce2f6d9365cba9869be4fc34fdd048fb89e83682a62302`）；`release\win-unpacked` 目录版 312,177,086 B。

## [1.4.1] — 2026-12-16

专注模式与弹出层键盘逻辑修复。修复 ProseMirror 拦截 `Esc` 导致正文内无法退出专注、专注中开新书后原生全屏未退出，以及开新书创建过程中 `Esc` 误关弹窗的问题；不改动数据结构，不新增联网或 AI 能力。

### 修复

- **正文内 `Esc` 无法退出专注**：`EditorPane.vue` 的 ProseMirror 会在自身 keydown 中对 `Esc` 调用 `preventDefault()`，原 `WriterView.vue` 的冒泡阶段监听因 `e.defaultPrevented` 直接跳过。现改为 `onFocusEscape` 在 `window` 捕获阶段先于编辑器处理，`preventDefault + stopPropagation` 后退出专注；正文、章节名输入框、源码视图与工具栏焦点下均可一次退出。
- **专注模式与弹窗 / 右键菜单的 `Esc` 层级**：捕获监听先检查输入法组合态、快捷键录制态、`anyModalOpen`、`modalStack` 与 `.context-menu`；有弹窗或菜单时让它们先响应 `Esc`，关闭后再按一次才退出专注。
- **专注模式开新书后窗口仍全屏**：`stores/app.ts` 的 `openBookById` 在退出专注前先调用 `setFocusMode(false)`，同步发送 `setFullscreen(false)`，避免界面已退出专注但原生窗口仍停留在全屏。
- **创建书稿中误关弹窗**：`NewBookModal.vue` 增加 `:close-on-escape="!creating"`，与「数据迁移」「设置」弹窗的忙碌态保护保持一致。

### 验证

- `npm run build:renderer` 成功；`node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.4.1）；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.4.1` 两个附件匿名直链 HTTP 200。
- `tests/e2e.cjs` 的 13b 步骤升级为：进入专注后点击 `.pm-editor` 再按 `Esc`、校验 `BrowserWindow.isFullScreen()` 为 true→false；随后以 `Ctrl+Alt+F` 从正文焦点进入专注并再次按 `Esc` 退出。

### 变更

- 版本与产物：`package.json` / `package-lock.json` 升至 `1.4.1`；`Wenhuo-Setup-1.4.1.exe`（95,799,486 B，SHA-256 `2ac761e08e19f0b66f45c97c76f322f740d4c20765864caafcd27e9628027c25`）、`Wenhuo-1.4.1-Portable.7z`（78,758,100 B，顶层 `Wenhuo-1.4.1-Portable/`，SHA-256 `e47c38deae8a411a3793262b24c4b4db4c9e9f3bfdbf9e5c541a9c227e1b0c7b`）；`release\win-unpacked` 目录版 312,171,407 B。
- README 下载卡片重渲染为 V1.4.1，下载直链、校验值与「更新与修复记录」同步；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改；公开仓库仍只含软件源码、文档与虚构演示素材。

> 更早版本（1.4.0 及以前）的完整变更记录见 [CHANGELOG_ARCHIVE.md](CHANGELOG_ARCHIVE.md)。
