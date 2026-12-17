# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-17 |
| 当前版本 | 文火 V1.8.0（`package.json`：`1.8.0`） |
| 当前阶段 | V1.8.0 写作台顺手度升级（FEAT-054 / REQ-067 / ADR-0010）：`CommandPalette.vue`（Ctrl+K 分「快捷动作/卷纲/跳转到章节」搜索与键盘跳转、进 `modalStack`）、`QuickStylePopover.vue`（顶栏 Aa 浮层：四主题、字号、行距、栏宽即时生效并自动保存、恢复默认）、`ShortcutsHelp.vue`（F1 当前自定义快捷键与写作小贴士）、章纲/卷纲工具条「复制模板/粘贴」与空状态「新建第一章」；默认快捷键 15 → 17 条（`open-command` Ctrl+K、`open-help` F1）且旧设置自动补键；新增本机剪贴板纯文本 IPC；不改数据库 schema 与书稿文件格式；代码、回归、文档、双形态打包与 Gitee 发行版同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-067 | 67 | 67 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-067 为 V1.8.0 写作台顺手度升级；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-054 | 54 | 54 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条、V1.6 1 条、V1.7 1 条、V1.8 1 条；FEAT-054 为 V1.8.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-055 起、新增需求从 REQ-068 起登记 |

## 2. 版本进度

| 版本 | 功能范围 | 状态 | 验证 |
|---|---|---|---|
| V0.1 | FEAT-001 → FEAT-018（书架、开新书、目录树、编辑器、自动保存、字数） | 已完成 | 端到端冒烟覆盖 |
| V0.2 | FEAT-019 → FEAT-025（状态不锁稿、筛选计数、右键、归档区、删除入系统回收站、本书回收站、窗口记忆） | 已完成 | 端到端冒烟覆盖 |
| V0.3 | FEAT-026 → FEAT-029（快照、预览回滚删除、全书检索、正则替换与替换前快照） | 已完成 | 端到端冒烟覆盖 |
| V0.4 | FEAT-030 → FEAT-036（辅助面板、设定卡片、灵感池、导出、自动备份、手动 ZIP、拖入导入） | 已完成 | 端到端冒烟覆盖（自动备份调度未做真实等待测试） |
| V1.0 | FEAT-037 → FEAT-045（主题、排版、快捷键、性能、离线、原子写/迁移、测试/文档/打包） | 已完成，已并入后续版本 | 构建 + 测试 + 打包 |
| V1.1 | 品牌重塑为「文火」；四主题（默认炉火 + 暖纸 + 玄墨 + 雾白）；BrandMark 与 build/icon.ico | 已完成，已并入后续版本 | 构建 + 存储测试 + 端到端 + 打包 + 打包冒烟 |
| V1.2 | FEAT-046→048：紧凑章节头、卷名设置与自由增删卷、MD/TXT/EPUB/HTML 四格式与整书/按卷/按章导出；V1.2.1 取消正文首行缩进并与章节头左对齐 | 已完成，已并入后续版本 | 构建 + 存储测试 + 端到端 + 打包 + 打包冒烟 |
| V1.3 | FEAT-049：完整数据 ZIP 导出、ZIP/解压文件夹导入、路径安全校验、同编号跳过、设置恢复；V1.3.1 安装向导自动创建 `wenhuo-writer` 子文件夹；V1.3.2 目录树卷章层级缩进 13px + 导轨 | 已完成，已并入后续版本 | 构建 + 存储测试 + 端到端 + 打包冒烟 + Gitee 发行版附件验证 |
| V1.4.x | FEAT-050：全局 Ctrl+N、每书上次章节、默认目录恢复、输入法组合态保护、多层弹窗 Esc 栈、单条底部提示、引用切换、移动/快照/书稿信息修复、导出弹窗加宽；V1.4.1 专注模式 Esc 捕获与原生全屏同步退出；V1.4.2 四主题层次/暖光与动效流畅度；V1.4.3–1.4.5 自定义安装目录页自动追加 `wenhuo-writer`、输入框即时显示与「浏览...」按钮完整显示 | 已完成，已并入后续版本 | 构建 + 存储测试 + 端到端 + 真实图形安装向导实测 + 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.5.0 | FEAT-051：章纲（每章独立大纲，`05_章纲/` 独立 Markdown、局部库 v2 `chapter_outlines` 索引与旧库自动备份迁移、编辑器三视图、提示词胶囊、侧栏已写标记、大纲按整书/按卷/按章合并导出 MD/TXT/HTML/EPUB、移动/复制/删除/备份/完整数据迁移携带） | 已完成 | 构建 + 存储测试 9/9 + 端到端 29 个检查点 + 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.6.0 | FEAT-052：设定类型元数据 `_types.json`；「全部」与各类型下新建；`CardEditorModal` 大弹窗逐项编辑；固定模板复制与粘贴解析批量建卡（一键 16 境界模板、单次 ≤200 张、`order` 排序）；`CardDetailModal` 关联胶囊连续跳转并返回上一张；`cardRelations.ts` 字段值同名自动关联与地点上级多级包含；`AuxPanel` 底部紧凑关系图谱；`RelationGraphModal` 左图右明细与未连线卡片区；备份与完整数据迁移携带 `_types.json` 与 `order` | 已完成 | 构建 + 存储测试 10/10 + 端到端 29 个检查点（含 17d）+ 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.7.0 | FEAT-053：卷纲独立 `05_章纲/第NN卷/_卷纲.md` 与局部库 v3 `volume_outlines` 索引（v1→v3、v2→v3 自动备份迁移并保留章纲索引）；`store` 卷纲状态/700ms 防抖/同步落盘；`EditorPane` 卷纲专用头部（可编辑卷名）与六个卷级提示词胶囊、独立输入区；顶栏第 4 视图「卷纲」；侧栏卷行 `.row-outline-btn`（已写高亮）与右键「写本卷卷纲」、回收站卷项卷纲字数；复制卷携带、软删保留/恢复/彻底删除清理/清空归零；大纲导出「卷 → 卷纲 → 各章章纲」合并 MD/TXT/HTML/EPUB 与导出弹窗卷纲/章纲计数；`Wenhuo-Setup-1.7.0.exe` 与 `Wenhuo-1.7.0-Portable.7z` | 已完成 | 构建 + 存储测试 12/12 + 端到端 31 个检查点（含 17e）+ 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.8.0 | FEAT-054：命令面板（`CommandPalette.vue`，Ctrl+K 或顶栏「跳转」，分「快捷动作/卷纲/跳转到章节」，搜索与 ↑/↓/Enter/Esc 键盘操作，进 `modalStack`）；Aa 排版速调浮层（`QuickStylePopover.vue`，四主题/字号 14–28/行距 1.7·1.9·2.15/栏宽 680·760·860 即时生效并自动保存、恢复默认、点外/Esc 关闭）；快捷键与写作小贴士（`ShortcutsHelp.vue`，F1 或顶栏信息图标，读取当前自定义绑定）；章纲/卷纲工具条「复制模板/粘贴」（剪贴板纯文本 IPC `clipboard:writeText/readText`，粘贴走既有 700ms 自动保存）；空状态「新建第一章」；默认快捷键 15 → 17 条（`open-command`、`open-help`）且旧设置自动补键；`Wenhuo-Setup-1.8.0.exe` 与 `Wenhuo-1.8.0-Portable.7z` | 已完成 | 构建 + 存储测试 12/12 + 端到端 32 个检查点（含 17f）+ 打包冒烟 5 步 + 仓库审计 + Gitee 发行版附件验证 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.8.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（21 份 docs 与行数已重算） |
| L0 | `00_项目宪法.md`、`01_术语表.md`、`ADR-0001` → `ADR-0010` | 已完成（术语表升 1.5 增 TERM-42「命令面板」；新增 ADR-0010；宪法正文未改） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（版本号同步 V1.8.0，新增 REQ-067 / FEAT-054） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（版本、产物与测试口径同步 V1.8.0；20 增 §4.5 写作台顺手度链路；21 注明本版无 schema 变更、快捷键 17 键自动补键；22 增顺手工具视觉/交互条目） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（版本号、写作页顺手工具、17 条快捷键与模板复制粘贴说明同步 V1.8.0） |

## 4. 验证记录（本轮 V1.8.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，153 modules transformed；主 JS 641.22 kB（gzip 219.50 kB），保留 >500 kB 警告（KI-004） | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 12/12 通过（本版无 schema 与存储层改动，回归既有 12 项全部通过） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 32 个检查点 `ALL PASSED`，页面错误 0（版本断言 1.8.0；新增 17f：卷纲/章纲模板复制校验、剪贴板写入标记后粘贴进卷纲并自动保存 `_卷纲.md`、Ctrl+K 打开命令面板搜索「卷纲」并 Esc 关闭、点顶栏「跳转」搜索「轻预览」回车切视图、Aa 浮层 A+ 字号 +1 与恢复 19px 及 Esc 关闭、F1 打开快捷键与写作小贴士） | `.e2e\*.png`、`.e2e\05g-command-palette.png`、`.e2e\05h-quick-style.png`、`.e2e\export-outline.md`、`.e2e\full-data.zip` |
| 免安装目录版 | `npm run build` | 生成 `release\win-unpacked\文火.exe`，目录 312,324,103B（约 297.9MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.8.0.exe`（95,822,071B，约 95.8MB，SHA-256 `6386bc3c44c2fe8cbb31c0a44b882bc60eba511c7fee61c84f74c0d3f409d9c5`） | `release\` |
| 绿色便携包 | `release\portable-stage-180\Wenhuo-1.8.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后在父目录以 7zr 最高压缩 | 生成 `release\Wenhuo-1.8.0-Portable.7z`（78,788,395B，约 78.8MB，顶层目录 `Wenhuo-1.8.0-Portable/`，SHA-256 `7ff5db5dd53497ad1f67bdbb21adf5b2af3f1769f8a009a33320a8a7674efd78`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5 步 `ALL PASSED`（版本断言 1.8.0；新增第 5 步打包版 Ctrl+K 命令面板打开/搜索/Esc 与 `clipboard:writeText/readText` 纯文本读写） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.8.0](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.8.0) | 安装版与绿色版附件上传成功，匿名直链 HTTP 200；仓库 `private=false` | 发行版附件 `Wenhuo-Setup-1.8.0.exe`、`Wenhuo-1.8.0-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.8.0.exe` 与 `Wenhuo-1.8.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-17，V1.8.0）

1. 设计与规范：新增 `ADR-0010-写作台顺手度升级.md`（背景、备选、选择、影响面、回滚）；`01_术语表.md` 升 1.5 新增 TERM-42「命令面板」并补写作页顺手工具固定文案；`00_项目宪法.md` 未改。
2. 新增组件：`src/components/CommandPalette.vue`（无业务数据，props 空，`@close`/`@action` 事件，三组条目、多词包含过滤、键盘 ↑/↓/Enter/Esc、打开纳入 `modalStack` 并暂停全局快捷键）；`QuickStylePopover.vue`（本地响应式初值取自 `store.settings`，串行队列调用 `store.updateSettings`，A−/A+ 14–28、行距三档、栏宽三档、四主题圆点、恢复默认、外部 pointerdown 与捕获 Esc 关闭、`prefers-reduced-motion` 取消入场动画）；`ShortcutsHelp.vue`（`wide` Modal，三张写作小贴士卡 + 动态读取当前绑定分组 + 固定按键表）。
3. 集成与 IPC：`WriterView.vue` 顶栏新增「跳转」胶囊按钮（`Ctrl K` 键帽，≤1240px 收为图标）、`Aa` 入口与 info 帮助按钮，`anyModalOpen` 纳入 `commandOpen/helpOpen`，`runAction` 增 `open-command`/`open-help`，`onPaletteAction` 映射导出/快照/替换/新增章卷/设置/帮助/返回书架；`EditorPane.vue` 章纲/卷纲 `.outline-tools` 增 `.outline-io`（复制模板/粘贴，模板含书名与六段小标题，粘贴读剪贴板插入光标或选区并 `queueOutlineSave`/`queueVolumeOutlineSave`），空状态新增 `empty-new-chapter`「新建第一章」；`shortcuts.ts`/`library.cjs` 默认快捷键 17 条并允许单键 F1–F12；`main.cjs` 引入 `clipboard` 并新增 `clipboard:writeText/readText`，`api.ts` 暴露 `writeClipboardText/readClipboardText`。
4. 回归与发布：`node --test tests\storage.test.cjs` 12/12、`node tests\e2e.cjs` 32 个检查点 `ALL PASSED`（0 页面错误，新增 17f）、`npx vite build` 成功（153 modules）、`npx vite build` + `node tests\smoke-packaged.cjs` 5 步 `ALL PASSED`、`npm run check:repo` 输出 `PASS`；安装版与绿色便携版生成并上传 Gitee 发行版 `v1.8.0`。
5. 文档与素材：重渲染 V1.8.0 下载卡片，新增命令面板与排版速调演示截图 `docs/assets/readme/command-palette.png`、`quick-style.png`；README、CHANGELOG、AGENTS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31 同步。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| V1.5.0 章纲与大纲导出 | 已完成 |
| V1.6.0 设定卡片体系与关系图谱 | 已完成 |
| V1.7.0 卷纲（每卷独立大纲）与卷纲/章纲合并导出 | 已完成 |
| V1.8.0 写作台顺手度升级（命令面板、排版速调、快捷键帮助、大纲模板复制粘贴与空状态开写） | 已完成 |