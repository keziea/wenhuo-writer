# 文火文档索引（docs/INDEX.md）

| 字段 | 内容 |
|---|---|
| 文档ID | DOC-INDEX |
| 文档版本 | 1.16.0 |
| 对应软件版本 | 文火 V1.16.0 |
| 最后更新日期 | 2026-12-24 |
| 关联需求功能编号 | REQ-061、REQ-075 / FEAT-048、FEAT-062 |
| 文档总数 | 32 份（不含本索引；L0 23 + L1 3 + L2 4 + L3 2）+ 本索引 1 份 + 根目录 6 份台账 |
| 状态口径 | 「已定稿」= 内容完成且与代码一致；所有文档末尾均有【已实现 / 未实现】两栏 |

## 1. 阅读顺序（新接手者必读）

1. 根目录 `AGENTS.md` → 2. `PROGRESS.md` → 3. `docs/INDEX.md`（本文件）→ 4. `L0_宪法/00_项目宪法.md` → 5. `L1_规格/10_需求规格说明书.md` → 6. `L2_实现/20_技术架构.md`。

层级规则：L0 宪法层极少改动；L1 规格层按版本变动；L2 实现层与代码同步；L3 使用层面向作者。两份文档冲突时以 L0 为准并登记 `KNOWN_ISSUES.md`。

## 2. L0 宪法层（极少改动）

| 文档ID | 文件 | 一句话摘要 | 状态 | 行数 |
|---|---|---|---|---:|
| DOC-L0-00 | `L0_宪法/00_项目宪法.md` | 锁定正文独立 Markdown、完全离线零内置 AI、书稿文件夹隔离、留白不催促、状态不锁稿、性能红线与变更程序（CONST-001 → CONST-009，1.4 按 ADR-0012 修订 CONST-002；关联编号补 REQ-075 / FEAT-062，软件版本同步 V1.16.0；导出中心不改 schema/目录模板/书稿格式）。 | 已定稿 | 121 |
| DOC-L0-01 | `L0_宪法/01_术语表.md` | 定义书稿、卷、章、开新书、快照、回收站、章纲、卷纲、命令面板、大纲导出、设定类型、关系图谱、固定模板、批量建卡、今日写作进度、写作统计、导出中心、AI 书稿模板包、单文件文本包、登记编号失配、损坏占位卡片、跨类型关联消歧、文中提及、写作光标可见性等 52 条唯一术语、固定界面文案与代码字段对照（术语表 2.2；V1.16.0 新增 TERM-52 导出中心与相关界面固定文案，映射 `books:export` 与 `wenhuo-settings-export` JSON）。 | 已定稿 | 121 |
| ADR-0001 | `L0_宪法/adr/ADR-0001-正文使用Markdown独立文件.md` | 决议正文与快照正文均为独立 `.md`，sqlite 只存元数据与索引，附备选对比、影响面与回滚。 | 已定稿 | 51 |
| ADR-0002 | `L0_宪法/adr/ADR-0002-桌面技术栈选型Tauri与Electron.md` | 对比 Tauri 与 Electron 的利弊，记录因无 Rust 工具链改用 Electron 的决定、影响与回滚路径。 | 已定稿 | 59 |
| ADR-0003 | `L0_宪法/adr/ADR-0003-编辑器内核选型ProseMirror.md` | 选定 ProseMirror + prosemirror-markdown 作为轻预览内核，textarea 保留为源码/章纲/卷纲视图。 | 已定稿 | 50 |
| ADR-0004 | `L0_宪法/adr/ADR-0004-书稿状态不产生只读锁.md` | 锁定三态仅作手动标签、任何状态不锁稿，归档为独立可恢复字段。 | 已定稿 | 48 |
| ADR-0005 | `L0_宪法/adr/ADR-0005-sqlite仅存元数据与迁移保证.md` | 定义全局库/局部库分工、`schema_version` 事务迁移、升级前备份与旧书稿兼容保证。 | 已定稿 | 63 |
| ADR-0006 | `L0_宪法/adr/ADR-0006-书稿文件夹隔离与整目录迁移.md` | 定义「一本书 = 一个独立书稿文件夹」模板、整目录复制迁移、回收站删除与 ZIP 备份规则。 | 已定稿 | 66 |
| ADR-0007 | `L0_宪法/adr/ADR-0007-章纲独立Markdown与05章纲目录.md` | 决议每章章纲为 `05_章纲/` 独立 Markdown、局部库升 v2 只加 `chapter_outlines` 索引表、大纲合并导出与数据迁移自动携带（V1.5.0）。 | 已定稿 | 53 |
| ADR-0008 | `L0_宪法/adr/ADR-0008-设定类型元数据与字段同名关联.md` | 决议设定类型存于 `02_设定资料/_types.json`、卡片 JSON 支持 `title/order`、固定模板由本机解析、字段值同名自动关联与地点上级包含，schema 不变（V1.6.0）；同名跨类型消歧由 ADR-0015 扩展。 | 已定稿 | 54 |
| ADR-0009 | `L0_宪法/adr/ADR-0009-卷纲独立Markdown与局部库v3.md` | 决议每卷卷纲为 `05_章纲/第NN卷/_卷纲.md` 独立 Markdown、局部库升 v3 只加 `volume_outlines` 索引表、大纲导出按「卷 → 卷纲 → 各章章纲」合并与数据迁移自动携带（V1.7.0）。 | 已定稿 | 56 |
| ADR-0010 | `L0_宪法/adr/ADR-0010-写作台顺手度升级.md` | 决议 V1.8.0 以纯前端组件新增 Ctrl+K 命令面板、Aa 排版速调浮层、F1 快捷键与写作小贴士、章纲/卷纲模板复制粘贴与空状态新建第一章，主进程仅加本机剪贴板纯文本 IPC，不改 schema、文件格式与离线约束。 | 已定稿 | 53 |
| ADR-0011 | `L0_宪法/adr/ADR-0011-流畅度与写作手感升级.md` | 决议 V1.9.0 以 80ms 序列化节流 + 700ms 防抖 + 全路径强制冲刷减轻输入链路、构建 `manualChunks` 拆分长缓存、底栏新增本机 localStorage 今日写作进度与每日字数目标，并修复章纲视图点当前章与灵感插入两处逻辑，不改数据库 schema 与文件格式。 | 已定稿 | 55 |
| ADR-0012 | `L0_宪法/adr/ADR-0012-AI书稿模板包与导入.md` | 决议 V1.10.0 新增本地纯文本 AI 书稿模板包导出与导入，按 CONST-007 修订 CONST-002 为「完全离线、零内置 AI」，不改 schema、书稿文件格式与快捷键；明确模板 9 文件、ZIP 顶层目录、清单字段、三路导入格式与校验回滚。 | 已定稿 | 60 |
| ADR-0013 | `L0_宪法/adr/ADR-0013-书稿重名编号与外部删除容错.md` | 决议 V1.11.0 同目录同名书稿文件夹自动追加 `002`/`003`/`004…`（开新书、AI 模板导入、完整数据迁移统一），新增 `pruneStaleRegistry` 失效登记自愈与删除失效书稿弹「移除失效书稿记录」（只改全局库不碰磁盘其他文件），不改 DDL/schema、书稿文件格式与快捷键。 | 已定稿 | 56 |
| ADR-0014 | `L0_宪法/adr/ADR-0014-书稿登记失配自愈与删除兜底.md` | 决议 V1.12.0 以 `book_info.id` 重绑失配登记（`reconcileRegistry`）、损坏书稿占位卡、`forgetBook` 无条件删除兜底（幽灵/缺失/失配/损坏，回收站不可用二次确认永久删除）、开新书失败回滚与 Windows 保留设备名规避，不改 DDL/schema、书稿文件格式与快捷键。 | 已定稿 | 58 |
| ADR-0015 | `L0_宪法/adr/ADR-0015-打开书稿流畅度与设定跨类型关联.md` | 决议 V1.13.0 打开书稿只等状态与当前章即切写作页、`books:aux` 单次后台加载、卡片/登记校验/封面文件指纹缓存、`openBook`/`reconcileRegistry` 单次落盘；设定关联同名跨类型按字段类型线索 > 同类型 > 非未分类 > 完整度 > 更新时间 > 编号消歧，支持括号类型提示、文中提及/反向提及跳转与跨类型「关联」选择器；不改 DDL/schema、书稿文件格式与快捷键。 | 已定稿 | 62 |
| ADR-0016 | `L0_宪法/adr/ADR-0016-四主题光标可见性与界面细节打磨.md` | 决议 V1.14.0 四主题新增 `--caret`（对比度 ≥ 7）、`--cursor-writer` 双描边 I-beam SVG 文本指针与 `--text-placeholder`（≥ 4.5），聚焦隐藏占位、`::selection` 显式强文字色、浅色弱提示提亮；纯 CSS 令牌、无 JS 光标层，不改 DDL/schema、目录模板、文件格式与快捷键；V1.14.1 鼠标指针部分由 ADR-0017 撤回（文末已加修订说明）。 | 已定稿 | 60 |
| ADR-0017 | `L0_宪法/adr/ADR-0017-撤回自定义鼠标指针恢复系统标准文本指针.md` | 决议 V1.14.1 按作者反馈撤回过大、观感差的自定义 SVG 鼠标指针，删除四主题 `--cursor-writer`，写作区与全部文本输入恢复系统标准 `cursor: text`；保留 `--caret` 高对比文本光标、`--text-placeholder`、聚焦隐藏占位、`::selection` 与浅色提亮；纯 CSS 改动，不改 DDL/schema、目录模板、文件格式与快捷键；V1.14.2 因系统单色指针瞬时发白已由 ADR-0018 修正（文末已加修订说明）。 | 已定稿 | 48 |
| ADR-0018 | `L0_宪法/adr/ADR-0018-主题标准形高对比文本指针.md` | 决议 V1.14.2 针对 Windows/Chromium 单色 I-beam 在 GPU MPO 下被错误合成导致移入写作区先发白后变黑，四主题新增 16×24 标准比例小号高对比 `--cursor-text`（3.2px 反差细边 + 1.4px 芯线，热点 8,12，暗色亮芯深边、浅色深芯浅边，`, text` 兜底），全局文本输入与写作区统一 `cursor: var(--cursor-text, text)`；保留 `--caret`/占位/选区；纯 CSS，不改 DDL/schema、目录模板、文件格式与快捷键。 | 已定稿 | 48 |
| ADR-0019 | `L0_宪法/adr/ADR-0019-本机写作统计台账.md` | 决议 V1.15.0 新增本机写作统计台账 `<userData>/writing-stats.json`：全部书稿当前总字数实时汇总（排除回收站章/卷），每日净写字数用总字数对账（可正可负，首次只建基线），每日写作时长按编辑器真实输入活动累计（60 秒空闲阈值，约 5 秒批量落盘，关窗同步落盘），书架与底栏双入口；不改任何数据库 schema、书稿目录模板、Markdown/大纲/卡片/快捷键与备份格式。 | 已定稿 | 53 |
| ADR-0020 | `L0_宪法/adr/ADR-0020-写作字数即时联动.md` | 决议 V1.15.1 修复字数不跟手：ProseMirror `docChanged` 用 `textBetween` 纯文本 `countPlainWords` 同帧计数（不序列化 Markdown），`pendingDocWordCount` 供 80ms 提交复用；store 按字数差量乐观同步 `writingStats` 总字数/今日净写字数/每日记录/当前书稿行；`applyWritingStats` 合并 `liveWordDelta` 防闪回；`flushSave` 仅在提交后未再输入时回填服务端字数；不改 DDL/schema、目录模板、文件格式、快捷键与离线约束。 | 已定稿 | 49 |
| ADR-0021 | `L0_宪法/adr/ADR-0021-导出中心与设定资料导出.md` | 决议 V1.16.0 导出中心：四类导出对象（书稿正文 / 大纲 / 整个设定 / 全部内容 ZIP）；新增 Word DOCX（`buildDocxBuffer` 复用已有 `adm-zip` 生成最小完整 OOXML，零新依赖）与设定 JSON，正文/大纲五格式、设定六格式，设定按钮可直达；全部内容统一格式打包 ZIP 并附说明、空部分跳过；不改 DDL/schema、书稿目录模板、Markdown/大纲/卡片 JSON、17 条快捷键与离线零 AI 约束。 | 已定稿 | 53 |

## 3. L1 规格层（每版变动）

| 文档ID | 文件 | 一句话摘要 | 状态 | 行数 |
|---|---|---|---|---|
| DOC-L1-10 | `L1_规格/10_需求规格说明书.md` | 以七字段表定义 REQ-001 → REQ-075 共 75 条需求、可测验收标准与功能映射，含 V1.16.0 导出中心（REQ-075/REQ-061：四类导出对象、正文/大纲五格式、设定六格式与类型筛选、全部内容 ZIP、设定面板直达导出，Word DOCX 与 JSON），以及 V1.15 写作统计与即时字数联动；优先级统计（P0 36 / P1 35 / P2 4）。 | 已定稿 | 158 |
| DOC-L1-11 | `L1_规格/11_功能清单.md` | 以六字段表定义 FEAT-001 → FEAT-062 共 62 条功能、所属版本 V0.1–V1.16、依赖与实现状态（全部已完成），并记录 V1.16.0 导出中心实现口径与验证（四对象、DOCX/JSON/ZIP、18/18、端到端 20a–20d、双形态产物与打包冒烟 5/5）。 | 已定稿 | 170 |
| DOC-L1-12 | `L1_规格/12_版本路线图.md` | 给出 V0.1 → V1.16.0 的进入条件、完成标准、各版明确不做与通用发布门禁（V1.16.0 导出中心，V1.15.1 写作字数即时联动，V1.15 写作统计本机台账，V1.14.2 四主题 16×24 主题配色标准形高对比文本指针，V1.14.1 撤回大号指针，V1.14 四主题写作光标可见性，V1.13 打开书稿流畅度与设定跨类型关联，V1.12 登记失配自愈与删除兜底）。 | 已定稿 | 278 |

## 4. L2 实现层（与代码同步）

| 文档ID | 文件 | 一句话摘要 | 状态 | 行数 |
|---|---|---|---|---|
| DOC-L2-20 | `L2_实现/20_技术架构.md` | 说明 Electron + Vue3 + ProseMirror + sql.js 选型、进程职责边界、模块落点（含章纲、卷纲、设定卡片、V1.8 顺手度 §4.5、V1.9 流畅度 §4.6、V1.10 AI 书稿模板包 §4.7、V1.13 打开书稿分层加载 §4.8、V1.14 四主题光标 §4.9、V1.15 写作统计与即时字数联动 §4.10、V1.16 导出中心链路 §4.11）、保存链路数据流、导出与模板导入链路、设定关联消歧与文中提及算法、完整数据包格式与安全导入流程、离线安全与性能方案。 | 已定稿 | 221 |
| DOC-L2-21 | `L2_实现/21_数据结构与文件规范.md` | 写全全局库与局部库 v3 可执行 DDL、`schema_version` 迁移步骤、书稿目录树模板、卡片 `title/order` 规则、快捷键 17 键自动补键、命名规则（重名 `原名`→`002`/`003`…、Windows 保留设备名追加 `_`、历史 ` (2)` 不改名）、`book_registry` 失效/失配自愈与 `forgetBook` 删除语义、损坏占位卡、旧书稿兼容、AI 书稿模板包规范、V1.15.0 本机写作统计台账，以及 V1.16.0 导出目标文件结构（设定 JSON `wenhuo-settings-export`、全部内容 ZIP 顶层 `<书名>-全部内容/` 与 `导出说明.txt`，不改任何数据库表结构）。 | 已定稿 | 233 |
| DOC-L2-22 | `L2_实现/22_视觉与交互规范.md` | 给出四主题设计令牌、V1.4.2 层次与暖光调校、写作页五种视图、设定页与关系图谱、V1.8 命令面板/排版速调/快捷键帮助、V1.9 今日进度与章纲交互修复、V1.10 书架顶栏「AI 书稿模板」入口与三步弹窗、V1.11 删除失效书稿确认与提示、V1.12 窗口聚焦自动刷新与「无法读取」损坏占位、V1.13 设定后台载入态/失败重试与跨类型关联选择器/文中提及样式、V1.14 高对比文本光标/主题 16×24 文本指针/占位与选区、V1.15 底栏 `.daily-goal` 写作统计入口与 `WritingStatsModal.vue` 规范、V1.15.1 字数即时联动、V1.16.0 导出中心四对象弹窗与设定面板「导出」按钮、弹窗层级栈及关键交互规则。 | 已定稿 | 224 |
| DOC-L2-23 | `L2_实现/23_开发与构建手册.md` | 记录环境要求、目录结构（32 个组件）、开发/测试/打包/仓库清洁审计命令、镜像配置、打包裁剪与 V1.16.0 产物体积（安装版 95,855,260B / 绿色包 80,851,335B）、`manualChunks` 分包结果、绿色包顶层目录与 7z 约束、NSIS 自定义安装脚本、Gitee 发行版附件规则与配额（V1.16.0 清理更早版本）、测试 18 项与步骤 22–30、20a–20d、故障排查与编码约定。 | 已定稿 | 185 |

## 5. L3 使用层（功能定型后）

| 文档ID | 文件 | 一句话摘要 | 状态 | 行数 |
|---|---|---|---|---|
| DOC-L3-30 | `L3_使用/30_用户操作手册.md` | 面向作者说明书架、开新书（同名书稿自动编号 `002/003/004…`）、导入单本书稿、AI 书稿模板包、数据迁移、卷名与章节、章纲与卷纲、V1.8/V1.9 顺手工具与今日进度入口、V1.15.0 写作统计与 V1.15.1 即时字数联动、V1.16.0 导出中心（书稿正文 / 大纲 / 整个设定 / 全部内容 ZIP；五/六格式、按卷按章与按类型勾选、设定面板直达导出）、V1.14.0–V1.14.2 四主题高对比文本光标与主题标准形文本指针、设定卡片体系、快照、检索替换、删除整本书（含外部删夹后无条件删除兜底与「无法读取」占位卡）、设置与常见问题。 | 已定稿 | 265 |
| DOC-L3-31 | `L3_使用/31_快捷键与备份恢复.md` | 列出 17 条默认快捷键与自定义规则、自动保存与快照策略、备份体系（V1.15.0 写作统计仅存本机 `writing-stats.json`，不随任何备份迁移；V1.16.0 导出中心支持正文/大纲/整个设定/全部内容 ZIP，只写用户选定位置，不属于备份体系）、AI 书稿模板包与普通书稿备份的区别、恢复操作与检查清单（含 V1.12.0 入口自愈、V1.13.0 缓存后台加载不改备份、V1.16.0 导出不改任何数据格式）。 | 已定稿 | 118 |

## 6. 根目录台账

| 文件 | 一句话摘要 | 状态 | 行数 |
|---|---|---|---:|
| `../AGENTS.md` | AI 接手唯一入口：必读顺序、硬性禁令、同步流程、当前版本 V1.16.0 与下一步编号（REQ-076 / FEAT-063）、关键命令与定位表（含导出中心、写作统计与即时字数联动、写作光标、设定关联、打开流畅度与删除自愈）、公开仓库与数据边界。 | 已定稿 | 118 |
| `../PROGRESS.md` | 状态台账：当前版本 V1.16.0、编号完成情况（75 需求 / 62 功能）、文档完成情况、验证记录（存储测试 18/18 / 端到端全部阶段含 20a–20d / 打包冒烟 5/5 / 双形态打包 / 仓库审计 / Gitee 发行版 v1.16.0 与 GitHub 公开镜像双附件哈希核验）、改动摘要与下一步。 | 已定稿 | 74 |
| `../CHANGELOG.md` | 版本变更日志：1.16.0 按 ADR-0021 升级导出中心（四对象、整个设定六格式与类型筛选、全部内容 ZIP、DOCX/JSON、设定面板直达导出）；1.15.1 即时字数联动；1.15.0 本机写作统计台账；1.14.2 四主题 16×24 `--cursor-text`；更早版本见 `CHANGELOG_ARCHIVE.md`。 | 已定稿 | 292 |
| `../CHANGELOG_ARCHIVE.md` | 版本变更日志历史归档：1.4.3 安装向导目录回归修复、1.4.2 暖色界面与动效优化、1.4.1 专注模式与弹出层键盘逻辑修复、1.4.0 全面细节打磨及双形态发行、1.3.2 目录缩进、1.3.1 安装向导自动追加子目录、1.3.0 完整数据导出导入与公开仓库、1.2.x 写作体验/导出、1.1.0 品牌与暖色主题、1.0.0 首个完整版本的新增、变更、已知折衷与安全说明。 | 已定稿 | 299 |
| `../KNOWN_ISSUES.md` | 已知问题 KI-001 → KI-027（KI-004 构建大包告警已关闭、KI-016 章纲边界、KI-017 设定卡片与图谱边界、KI-018 卷纲边界、KI-019 命令面板/排版速调/大纲模板边界、KI-020 旧今日进度边界已由 V1.15.0 关闭、KI-021 AI 书稿模板包边界、KI-022 重名编号与外部删除容错边界、KI-023 轻量自愈/损坏库不自动修复边界、KI-024 进程内缓存/同名消歧/文中提及不进图谱边界、KI-025 写作光标边界、KI-026 写作统计本机台账边界、KI-027 V1.16.0 导出中心 MOBI/AZW3/PDF、按卷全部内容包、按章拆多文件、设定 JSON 回导与图谱图片导出边界）、文档冲突记录（已修订 31 项，无未决）与待办优先级。 | 已定稿 | 90 |
| `../README.md` | 项目门面：顶部醒目下载区（V1.16.0 安装版 `.exe` 与绿色便携版 `.7z` 可点击卡片及直链、SHA-256、Gitee 发行版与 GitHub 镜像入口）、公开仓库说明、演示界面截图（含新版导出中心与整个设定导出）、V1.16.0 导出中心、V1.15.1 写作统计与即时字数联动、V1.14.2 四主题高对比文本指针等特性、数据存放与隐私、持续更新的「更新与修复记录」、源码构建与文档导航。 | 已定稿 | 292 |

## 7. 关键事实速查

| 主题 | 唯一事实源 |
|---|---|
| 术语叫法 | `L0_宪法/01_术语表.md` |
| 宪法红线与变更程序 | `L0_宪法/00_项目宪法.md` |
| 需求七字段与验收标准 | `L1_规格/10_需求规格说明书.md` |
| 功能六字段与状态 | `L1_规格/11_功能清单.md` |
| 数据库 DDL 与迁移 | `L2_实现/21_数据结构与文件规范.md` + `electron/services/db.cjs` |
| 设计令牌 | `L2_实现/22_视觉与交互规范.md` + `src/style.css` |
| 构建/测试/打包命令 | `L2_实现/23_开发与构建手册.md` |
| 快捷键默认值 | `L3_使用/31_快捷键与备份恢复.md` + `src/utils/shortcuts.ts` |
| 导出格式与范围规则 | `L1_规格/10_需求规格说明书.md` REQ-061/REQ-064/REQ-066/REQ-075 + `electron/services/library.cjs` `buildExport`/`_buildSettingsExport`/`_buildAllExport` + `L0_宪法/adr/ADR-0021-导出中心与设定资料导出.md` + `20` §4.11 + `22` 导出中心弹窗 |
| 导出中心四对象、DOCX/JSON/全部内容 ZIP 与设定面板直达导出 | `L0_宪法/adr/ADR-0021-导出中心与设定资料导出.md` + `10` REQ-075 + `11` FEAT-062 + `20` §4.11 + `21` 导出文件结构 + `22` 导出中心弹窗 + `ExportModal.vue` + `AuxPanel.vue` `.export-settings-btn` + `WriterView.vue` `openExport` + `library.cjs` `buildDocxBuffer/buildEpubBuffer` + `tests/e2e.cjs` 20a–20d |
| 章纲存储与大纲导出规则 | `L0_宪法/adr/ADR-0007-章纲独立Markdown与05章纲目录.md` + `10` REQ-064 + `21` §3–§5 + `bookStore.cjs` `readOutline/saveOutline` |
| 卷纲存储与合并导出规则 | `L0_宪法/adr/ADR-0009-卷纲独立Markdown与局部库v3.md` + `10` REQ-066 + `21` §3–§5 + `bookStore.cjs` `readVolumeOutline/saveVolumeOutline` |
| 命令面板、排版速调、F1 帮助与大纲模板复制粘贴 | `L0_宪法/adr/ADR-0010-写作台顺手度升级.md` + `10` REQ-067 + `20` §4.5 + `src/components/CommandPalette.vue`、`QuickStylePopover.vue`、`ShortcutsHelp.vue`、`EditorPane.vue` |
| 流畅度、构建分包与今日写作进度 | `L0_宪法/adr/ADR-0011-流畅度与写作手感升级.md` + `10` REQ-068 + `20` §4.6 + `21` 本机 localStorage 段 + `src/stores/app.ts`、`EditorPane.vue`、`editorBridge.ts`、`vite.config.ts` |
| AI 书稿模板包与三路导入规则 | `L0_宪法/adr/ADR-0012-AI书稿模板包与导入.md` + `10` REQ-069 + `20` §4.7 + `21` 模板包规范 + `electron/templates/ai-book/` + `electron/services/aiTemplate.cjs` + `library.cjs` `exportAiTemplate/importAiTemplate` + `src/components/AiTemplateModal.vue` |
| 书稿重名自动编号与外部删除容错 | `L0_宪法/adr/ADR-0013-书稿重名编号与外部删除容错.md` + `10` REQ-013/REQ-070 + `21` 重名规则与失效登记段 + `library.cjs` `duplicateOrdinalSuffix/uniqueFolderPath/pruneStaleRegistry` + `main.cjs` `confirmDeleteBook` + `ShelfView.vue`/`BookCard.vue`/`stores/app.ts` |
| 登记失配自愈、删除兜底与建书加固 | `L0_宪法/adr/ADR-0014-书稿登记失配自愈与删除兜底.md` + `10` REQ-013/REQ-071 + `21` `book_registry` 段 + `library.cjs` `reconcileRegistry/_rekeyRegistration/_dropRegistrationRow/forgetBook/_fallbackSummary/readBookInfoIdFromFolder/sanitizeFileName` + `main.cjs` `confirmDeleteBook` + `ShelfView.vue`/`BookCard.vue`/`BookRow.vue`/`api.ts` |
| 打开书稿流畅度、辅助数据后台加载与缓存 | `L0_宪法/adr/ADR-0015-打开书稿流畅度与设定跨类型关联.md` + `10` REQ-072 + `20` §4.8 + `src/stores/app.ts` `openBookById/loadAuxData/ensureAuxLoaded` + `library.cjs` `loadBookAux/_cardsCache/_verifyCache` + `bookStore.cjs` `getInfoId/_coverCache` + `main.cjs` `books:aux` + `AuxPanel.vue` |
| 设定跨类型关联消歧、文中提及与关联选择器 | `L0_宪法/adr/ADR-0015-打开书稿流畅度与设定跨类型关联.md` + `10` REQ-065/REQ-072 + `20` §4.3/§4.8 + `22` §7 + `30` §3 + `src/utils/cardRelations.ts` + `CardDetailModal.vue` + `CardEditorModal.vue` |
| 设定类型、固定模板与关系图谱 | `L0_宪法/adr/ADR-0008-设定类型元数据与字段同名关联.md` + `10` REQ-065 + `21` §3 + `electron/services/cards.cjs` + `src/utils/cardRelations.ts` |
| 四主题高对比文本光标、主题标准形文本指针与占位可见性 | `L0_宪法/adr/ADR-0016-四主题光标可见性与界面细节打磨.md` + `ADR-0017-撤回自定义鼠标指针恢复系统标准文本指针.md` + `ADR-0018-主题标准形高对比文本指针.md` + `10` REQ-073 + `20` §4.9 + `22` §1/§2.5/§7 + `src/style.css`（`--caret`/`--cursor-text`/`--text-placeholder`）+ `EditorPane.vue` + `tests/e2e.cjs` 步骤 29 |
| 写作统计（每日净写字数、每日写作时长、全部书稿当前总字数与按日历史） | `L0_宪法/adr/ADR-0019-本机写作统计台账.md` + `10` REQ-074 + `20` §4.10 + `21` `<userData>/writing-stats.json` 段 + `22` 写作统计弹窗规范 + `electron/services/stats.cjs` + `library.cjs` `getWritingStats/addWritingSeconds/seedLegacyWritingWords` + `bookStore.cjs` `getActiveWordTotal/getStatsSummary` + `stores/app.ts` + `WritingStatsModal.vue` + `tests/e2e.cjs` 步骤 30 |
| 写作字数即时联动（纯文本同帧计数、乐观统计对账、保存返回不回退） | `L0_宪法/adr/ADR-0020-写作字数即时联动.md` + `10` REQ-038/REQ-074 + `20` §4.10 + `22` 底栏/弹窗规范 + `src/utils/wordCount.ts` `countPlainWords` + `EditorPane.vue` `docChanged` 即时计数 + `stores/app.ts` `adjustStatsForWordDelta/updateLiveWordCount/applyWritingStats/flushSave` + `tests/e2e.cjs` 步骤 30 |
| 完整数据包格式与导入安全规则 | `L1_规格/10_需求规格说明书.md` REQ-062 + `L2_实现/20_技术架构.md` §4.1 + `library.cjs` `exportAllData`/`importAllData` |
| 安装目录自动追加子目录规则 | `build/installer.nsh` + `L2_实现/23_开发与构建手册.md` §5 |
| 当前版本与下一步 | `PROGRESS.md` + `AGENTS.md` §4 |

## 8. 文档规范自检

| 规则 | 现状 |
|---|---|
| 每份文档头部固定元信息表（文档ID/文档版本/对应软件版本/最后更新日期/关联需求功能编号） | 32 份 docs 文档（含本索引）与根目录台账具备；ADR 使用同一五字段表 |
| 单份文档 ≤300 行（超过拆分并登记） | 全部 ≤300；docs 体系最长 `L1_规格/12_版本路线图.md` 278 行、`L3_使用/30_用户操作手册.md` 265 行、`L2_实现/21_数据结构与文件规范.md` 233 行；根目录最长 `CHANGELOG_ARCHIVE.md` 299 行、`CHANGELOG.md` 292 行、`README.md` 292 行 |
| 术语唯一 | 全部文档与界面文案统一使用 `01_术语表.md` 叫法；V1.7.0 新增「卷纲」（TERM-41），V1.8.0 新增「命令面板」（TERM-42），V1.9.0 新增「今日写作进度」（TERM-43），V1.10.0 新增「AI 书稿模板包」（TERM-44）与「单文件文本包」（TERM-45），V1.12.0 新增「登记编号失配」（TERM-46）与「损坏占位卡片」（TERM-47），V1.13.0 新增「跨类型关联消歧」（TERM-48）与「文中提及」（TERM-49），V1.14.0 新增「写作光标可见性」（TERM-50），V1.15.0 新增「写作统计」（TERM-51）并修订 TERM-43，V1.16.0 新增「导出中心」（TERM-52） |
| 源码可追溯 | 所有后端 `.cjs`、前端 `.ts/.vue`、测试文件顶部保留「服务需求 / 对应功能」注释；V1.16.0 相关文件已同步 REQ-075/REQ-061 与 ADR-0021（`library.cjs`、`main.cjs`、`api.ts`、`ExportModal.vue`、`AuxPanel.vue`、`WriterView.vue`、`storage.test.cjs`、`e2e.cjs`、`smoke-packaged.cjs`），V1.15.0–V1.15.1 统计文件保留 REQ-074 / FEAT-061 / ADR-0019/0020 |
| 文档冲突 | 以 L0 为准，已在 `KNOWN_ISSUES.md` 登记 DOC-CONFLICT-001 → DOC-CONFLICT-031，当前无未决冲突 |
| 已实现 / 未实现 | 每份文档末尾均保留两栏且与本轮代码事实一致，无虚报或省略 |