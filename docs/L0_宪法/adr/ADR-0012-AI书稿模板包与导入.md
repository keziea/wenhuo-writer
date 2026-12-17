# ADR-0012 AI 书稿模板包（导出完整模板与导入 AI 写好的书稿工程）

| 字段 | 内容 |
|---|---|
| 文档ID | ADR-0012 |
| 文档版本 | 1.0 |
| 对应软件版本 | 文火 V1.10.0 |
| 最后更新日期 | 2026-12-17 |
| 关联需求/功能编号 | REQ-069；FEAT-056 |

## 1. 背景

作者希望外部 AI 写的整本书能直接进文火阅读与续写，因此软件需要「导出完整模板」：把书稿目录结构、文件命名、正文与章纲/卷纲占位、`wenhuo-book.json` 清单、设定类型与固定模板、逐文件说明与给 AI 的一句话提示词打包交付给任意 AI；AI 按模板产出后，文火能一键导入生成真实书稿文件夹与局部库，并进入永久数据。该能力与 CONST-002「完全离线、零 AI」的旧表述存在字面冲突：旧条款禁止界面出现 AI 字样、禁止提示词界面。本次由作者明确要求新增该功能，且功能本质是**本地纯文本模板的导出与解析导入**，不包含任何 AI SDK、模型调用、联网请求或自动生成；界面上的「AI」只用于提示作者把模板交给外部 AI、再把结果导回。因此按 CONST-007 先立 ADR，把 CONST-002 收紧为「完全离线、零内置 AI」并修订字面约束，再实施功能。

## 2. 备选方案

| 方案 | 做法 | 优点 | 缺点 | 结论 |
|---|---|---|---|---|
| A. 只导出 `01_正文` 文件夹说明 | 仅给一份说明书，AI 自由发挥目录 | 实现最简 | 目录/文件名/清单不统一，导入要猜结构，极易失败 | 否决 |
| B. 导入时调用外部 AI 或内置模型补齐 | 在线/内置模型解析与补全 | 对 AI 输出容错高 | 违反离线与零内置 AI 红线，增加体积、权限与隐私风险 | 否决 |
| C. 导出 ZIP 模板工程 + 三种本地导入方式 | ZIP 内含说明、提示词、清单、目录骨架、设定模板；导入支持 ZIP、解压文件夹、单文件文本包；全部本地校验与落盘 | 兼容能写文件的 AI 与只能聊天的 AI；不联网、不改 schema、正文仍是独立 Markdown；失败可完整回滚 | 需维护模板说明与清单校验，文本包需固定文件标记 | 采纳 |

## 3. 最终选择

1. **模板工程**（`electron/templates/ai-book/`，9 个文件）：`先读我-给AI的完整说明.md`（逐文件格式、命名、正文规则、卷纲/章纲六段模板、设定类型与固定模板示例、自检清单、导入步骤）、`给AI的一句话提示词.txt`、`wenhuo-book.json`（1 卷 1 章骨架）、`示例-单文件输出格式.txt`（2 章完整示例）、空正文 `01_正文/第01卷/第0001章.md`、`05_章纲/第01卷/_卷纲.md` 与 `第0001章.md`、`02_设定资料/_types.json`（默认四类型）与 `02_设定资料/卡片清单.md`（仅注释示例，复用固定模板语法）。
2. **模板 ZIP 导出**（`aiTemplate.cjs` `listTemplateEntries/readAiTemplatePrompt`、`library.exportAiTemplate`、`main.cjs` `aiTemplate:prompt/export`）：ZIP 顶层目录 `文火AI书稿模板/`，原子写入（临时文件 + rename）；默认文件名 `文火AI书稿模板-<时间戳>.zip`，路径由原生保存框确认。
3. **工程清单 `wenhuo-book.json`**（`normalizeManifest`）：`kind=wenhuo-ai-book-template`、`schemaVersion=1`（大于 1 拒绝并提示升级）、`book{title,status,tags}`、`volumes[{folderName,title,chapters[{title,file}]}]`、`inspirations[]`；卷目录必须 `^第\d{2,3}卷$`，章正文必须在 `01_正文/<folderName>/第NNNN章.md` 且匹配 `^第\d{4,5}章\.md$`，路径经 `assertSafeRelPath` 拒绝盘符、绝对路径、空段、`.`、`..` 与过深层级；上限 200 卷 / 5000 章 / 500 条灵感；缺省 `file` 与缺省 `folderName` 自动补标准名。
4. **三种导入方式**（`library.importAiTemplate`、`main.cjs` `aiTemplate:importFile/importFolder/importPaste`）：
   - ZIP：`extractZipSafely` 安全解压到 `userDataDir/ai-template-<pid>-<时间>` 临时目录；
   - 文件夹：`locateProjectRoot` 最多向下 4 层定位含 `wenhuo-book.json` 的工程根（兼容外层多包一层）；
   - 单文件文本包：`parseBundle` 按 `===WENHUO-FILE: 相对路径===` 与 `===WENHUO-END===` 拆文件（兼容整段包在 Markdown 代码围栏中），拒绝重复路径与越界路径，跳过 `.meta/`、`.sqlite`/`.sqlite3` 并记入 `skippedFiles`，再写到临时目录。
5. **落盘与回滚**：按清单读取正文、卷纲、章纲、`_types.json`、`卡片清单.md`（仅注释或空白时 `isEmptyCardMarkdown` 跳过，否则复用 `parseCardTemplate` 解析；解析错误直接报错），由 `BookStore.createFromProject` 在 `defaultSaveDir` 下创建去重后的书稿文件夹与 `.meta/book.sqlite`（局部库仍 v3、全局库 v1、不改 schema、正文与大纲仍为独立 `.md`），随后登记 `book_registry`、写类型/卡片/灵感，返回 `{bookId,title,folderPath,volumeCount,chapterCount,cardCount,inspirationCount,warnings,skippedFiles}`；任一步失败关闭缓存、删除半成品文件夹、撤销登记并清理临时目录，最后 `importAiTemplate` 不自动打开书稿，前端提供「打开《书名》」按钮。
6. **前端入口**（`ShelfView.vue`、`AiTemplateModal.vue`）：书架顶栏新增「AI 书稿模板」按钮打开宽弹窗；弹窗顶部三步流程条（导出模板 → 交给任意 AI → 导回文火），第一块「导出完整模板（ZIP）」+「复制给 AI 的提示词」，第二块「导入 AI 写好的书稿」三页签（选择文件 / 选择文件夹 / 粘贴 AI 回复），成功后展示书名与卷/章/卡片/灵感统计、保存路径、警告与忽略文件，并提供「打开《书名》」按钮；导入成功后刷新书架。
7. **宪法修订**：`00_项目宪法.md` 升 1.2，CONST-002 改名为「完全离线、零内置 AI」：软件不包含内置 AI 模型/接口、模型配置、联网请求、遥测、更新检查与云同步，但允许本地纯文本的「AI 书稿模板包」导出/导入；界面「AI」字样仅用于说明与外部 AI 的模板交接。校验方式更新为全局搜索无模型/网络调用、外网拦截与打包冒烟校验提示词 IPC。
8. **兼容性与边界**：局部库 `BOOK_SCHEMA_VERSION=3`、全局库 `schema_version=1`、书稿目录模板、Markdown 格式、17 条快捷键、设置结构均不变；不新增网络依赖；外部 AI 输出质量、非标准文件名、超出上限的卷章数量由校验拒绝并给出中文原因；导入不自动执行任何脚本或二进制。

## 4. 影响面

| 影响对象 | 影响 |
|---|---|
| `docs/L0_宪法/00_项目宪法.md` | 升 1.2，CONST-002 改为「完全离线、零内置 AI」并注明 AI 模板包例外边界 |
| `docs/L0_宪法/01_术语表.md` | 升 1.7，新增 TERM-44「AI 书稿模板包」、TERM-45「单文件文本包」及固定文案/代码对照 |
| `electron/templates/ai-book/*` | 新增 9 个纯文本模板文件 |
| `electron/services/aiTemplate.cjs` | 新增：模板枚举、提示词读取、清单规范化、文本包解析、文件写入、工程根定位、空卡片判断 |
| `electron/services/bookStore.cjs` | 新增 `createFromProject` 从模板工程一次性建书稿目录、卷章、章纲/卷纲与局部库 |
| `electron/services/library.cjs` | 新增 `exportAiTemplate` / `importAiTemplate`（三来源、校验、落盘、回滚） |
| `electron/main.cjs`、`electron/preload.cjs`、`src/api.ts` | 新增 5 个 `aiTemplate:*` IPC 与前端方法/类型；preload 头部注释补 REQ-069/FEAT-056/ADR-0012 |
| `src/components/ShelfView.vue`、`src/components/AiTemplateModal.vue` | 书架顶栏入口、键盘守卫、弹窗 UI 与样式 |
| 测试 | `tests/storage.test.cjs` 新增第 13 项（模板 ZIP 9 文件、ZIP/文本包/文件夹导入、设定与灵感落盘、非法 kind 回滚、无标记报错）；`tests/e2e.cjs` 新增步骤 22；`tests/smoke-packaged.cjs` 补提示词 IPC 与版本 1.10.0 |
| 文档与版本 | `10`/`11`/`12`/`20`/`21`/`22`/`23`/`30`/`31`、README、CHANGELOG、PROGRESS、AGENTS、KNOWN_ISSUES、INDEX 与 `package.json` 1.10.0 同步 |

## 5. 回滚方式

回滚到 V1.9.0 时删除 `src/components/AiTemplateModal.vue` 与 `electron/templates/ai-book/`、`electron/services/aiTemplate.cjs`，移除 `library.cjs` 的 `exportAiTemplate/importAiTemplate`、`bookStore.cjs` 的 `createFromProject`、`main.cjs` 的 5 个 `aiTemplate:*` IPC、`api.ts` 的类型与方法、`ShelfView.vue` 的入口与弹窗挂载，恢复 `00_项目宪法.md` CONST-002 旧表述与术语表 1.6。由于未改任何数据库 schema 与书稿文件格式，已导入书稿在旧版本中可作为普通书稿直接打开，无需迁移；多出的模板文件与 IPC 不被旧版调用。

## 6. 已实现 / 未实现

| 已实现 | 未实现 |
|---|---|
| 书架顶栏「AI 书稿模板」入口与三步式宽弹窗；导出 9 文件模板 ZIP（原子写入）与一键复制提示词；导入支持 ZIP、解压文件夹（自动定位工程根）、粘贴单文件文本包（兼容代码围栏、忽略 `.meta`/`.sqlite`）；校验 `kind/schemaVersion/路径/卷章命名/上限`，复用固定模板解析卡片与 `_types.json`，落盘正文/章纲/卷纲/卡片/灵感并生成局部库 v3、失败完整回滚；存储测试 13/13、端到端步骤 22、打包冒烟 5 步通过。 | 不内置任何 AI 生成或联网解析；不提供模板可视化编辑器与自定义模板文件（模板随版本内置）；不导入二进制附件、封面图片或 `.meta/book.sqlite`；不支持 Word/PDF 输出版式或非标准目录名自动纠正；外部 AI 产出的内容质量与事实正确性由作者自行校对。 |