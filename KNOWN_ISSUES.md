# KNOWN_ISSUES.md — 已知问题与待办

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-17 |
| 对应软件版本 | 文火 V1.7.0 |
| 严重级别口径 | 高 = 阻断写作或数据风险；中 = 影响体验但可绕过；低 = 工程化/验证/优化项 |

## 1. 已知问题清单

| 编号 | 级别 | 类型 | 描述 | 影响 | 当前状态/处理建议 |
|---|---|---|---|---|---|
| KI-001 | 低 | 验证缺口 | REQ-050 要求在 165Hz / 240Hz 屏幕上实测「连续输入 200 字无肉眼可感卡顿」，当前开发环境无相应物理显示器，未产出实测报告。实现层已落实 ProseMirror 增量事务、虚拟滚动、`backgroundThrottling:false`、仅 `transform/opacity` 动效与无循环动画。 | 验收证据不完整，功能本身可用 | 待有高刷显示器时按 REQ-050 口径补测并登记结果；不虚报已通过实测 |
| KI-002 | 中 | 架构折衷 | 原规格要求 Tauri + Rust + WebView2；交付环境无 cargo/rustc，最终采用 Electron（ADR-0002）。经语言包与 sql.js 裁剪后安装包约 95.8MB、绿色包约 78.8MB，体积与内存占用仍高于 Tauri。 | 安装包较大；无 Rust 后端与 WebView2 专项验证 | 已在 ADR-0002 记录备选与迁移路径；如未来具备 Rust 工具链可按 ADR 回滚方案迁移 |
| KI-003 | 低 | 测试覆盖 | 打包产物只运行 4 步冒烟 `tests/smoke-packaged.cjs`（启动进书架、离线拦截、空书名开新书、自动保存且正文不入库），完整 31 个检查点端到端仅在源码目录 Electron 运行。 | 打包版边缘流程回归覆盖少于源码版 | 保留 `tests/smoke-packaged.cjs`；后续可将 `tests/e2e.cjs` 参数化以复用打包 exe |
| KI-004 | 低 | 构建警告 | `npx vite build` 提示单个 chunk 约 620.50KB（>500KB 警告），主要为 Vue + ProseMirror + 设定卡片/关系图谱 + 卷纲主包。 | 不影响功能；冷启动解析量略大 | 后续可在 `vite.config.ts` 用 `manualChunks` 拆分 ProseMirror 与弹窗组件，并同步 23 文档 |
| KI-005 | 低 | 交互一致性 | 写作页不响应 `new-book`（`Ctrl+N`）快捷键（仅书架响应）。 | 已关闭：V1.4.0 在 `WriterView.vue` 接管 `new-book` 并挂载 `NewBookModal`，写作页 Ctrl+N 可直接开新书，取消不丢当前书稿；端到端 3b3 已覆盖。 | 无需处理 |
| KI-006 | 低 | 交互记忆 | `openBookById` 打开书稿后总是选中第一章，不记忆该书稿上次所在章节。 | 已关闭：V1.4.0 在 `stores/app.ts` 用本机 `localStorage`（`wenhuo:last-chapter:<bookId>`）记录每书上次成功载入的章节，再次打开优先恢复，找不到回退第一章；不写入书稿数据或导出包，端到端 17 已覆盖。 | 无需处理 |
| KI-014 | 高 | 安装向导 | 安装向导自选安装位置后「自动创建 `wenhuo-writer` 子目录」失效：旧版 `WenhuoDirectoryLeave` 用 `GetWindowText` 读取目录控件 1019 返回空串，导致 `$INSTDIR` 被清空、安装路径异常。 | 已关闭：V1.4.3 改为直接规范化 NSIS 已写入的 `$INSTDIR` 并用 `WM_SETTEXT` 写回目录控件；V1.4.4 进一步将默认 `MUI_PAGE_DIRECTORY` 替换为自定义 nsDialogs 目录页，浏览选定父目录后输入框即时显示追加 `wenhuo-writer` 后的完整路径；真实图形安装器实测选 `C:\Users\miracle` 后框内立刻显示 `C:\Users\miracle\wenhuo-writer`，安装到 `...\Apps` 后完整落在 `...\Apps\wenhuo-writer`，静默卸载清理干净。 | 无需处理 |
| KI-015 | 中 | 安装向导 | V1.4.4 自定义目录页「浏览...」按钮宽度仅 12u，文字被裁掉只显示「览」；目录页间距偏紧；路径逻辑未覆盖 `/` 路径、`E:/` 盘符根即时补全与浏览起点父目录。 | 已关闭：V1.4.5 重排目录页（输入框自适应 `-82u`、按钮 `58u` 完整显示并与输入框对齐、分组框/说明/示例间距优化）；`WenhuoEnsureSubdir` 兼容末尾 `/` 与 `/wenhuo-writer`，`WenhuoDirectoryChanged` 兼容 `E:/`，`WenhuoDirectoryBrowse` 以父目录为起点并同步 `$INSTDIR`，`WenhuoDirectoryLeave` 空结果回退；最终图形向导实测「浏览...」完整显示、选定父目录即时显示、临时目录安装完整落盘并卸载清理干净。 | 无需处理 |
| KI-013 | 中 | 键盘逻辑 | 专注模式下光标位于 ProseMirror 正文内时按 `Esc` 无法退出专注；专注模式中通过 `Ctrl+N` 开新书后原生全屏未同步退出；开新书创建过程中 `Esc` 可提前关闭弹窗。 | 已关闭：V1.4.1 在 `WriterView.vue` 窗口捕获阶段处理 `Esc`（先检查弹窗栈/右键菜单/输入法/快捷键录制），`stores/app.ts` 的 `openBookById` 退出专注时同步退出原生全屏，`NewBookModal.vue` 创建中禁用 Esc；端到端 13b 覆盖正文内 Esc、快捷键进入与原生全屏断言。 | 无需处理 |
| KI-007 | 低 | 迁移验证 | 数据库迁移框架与 v1 基线已验证（含 `SCHEMA_TOO_NEW`、升级前备份回调代码路径），但没有真实 v2 迁移可供端到端演练。 | 已关闭：V1.5.0 局部库版本升到 2 并新增 `chapter_outlines` 迁移；`tests/storage.test.cjs` 新增「旧版 v1 书稿库自动升级到 v2」用例（手工降级库文件与目录，重开后验证 `04_导出备份/数据库迁移备份/` 有备份、`schema_version=2`、旧章节全部补行）；后续新增 v3 仍按 23 §7 与 21 §6 补旧库测试。 | 无需处理 |
| KI-016 | 低 | 功能边界 | 章纲为独立大纲层，不参与全书检索替换、章节快照回滚与 `Ctrl+Alt+S` 手动快照；大纲导出不嵌入封面图，也不按章分文件输出。 | 符合 ADR-0007「不混正文、不误改大纲」的设计取舍 | 如需章纲快照/检索或大纲按章分文件，须先走需求与 ADR 流程（REQ-067+/FEAT-054+） |
| KI-017 | 低 | 功能边界 | V1.6.0 设定卡片与关系图谱完全离线：固定模板只负责复制与解析，不内置 AI 生成；同名关联按完整 title 匹配，同名多张卡片存在歧义时不自动连线；地点层级只认「上级地点」等上级字段，不推断行政区划；图谱自动环形布局，不支持手动拖动节点或跨书稿关联。 | 复杂关系需通过规范字段名或 `[[名称]]` 明确表达 | 后续如需手动布局、跨书稿关联或更多关系类型，须先登记 REQ-067+/FEAT-054+ 并按 ADR-0008 扩展 |
| KI-018 | 低 | 功能边界 | V1.7.0 卷纲为独立大纲层：不提供卷纲版本快照与回滚，不参与全书检索替换，不提供卷纲单独文件导出（选按卷范围导出大纲可只输出该卷）；卷纲与章纲一样不嵌入封面图；卷纲视图本身不在专注模式内独立切换。 | 符合 ADR-0009「卷纲不混正文、不混章纲、不误改大纲」的设计取舍；可导出一份卷纲+章纲的按卷大纲替代单文件需求 | 如需卷纲快照/检索/单文件导出，须先走需求与 ADR 流程（REQ-067+/FEAT-054+） |
| KI-008 | 低 | 外部修改 | 软件不监听书稿文件夹外部变更：用其他编辑器直接修改 `.md` 后，需切换章节或重新打开书稿才载入最新内容；若在软件内继续编辑旧内容可能覆盖外部修改。 | 多工具同时编辑同一章时有覆盖风险 | 已在 30/31 与 ADR-0001 说明；后续可加文件 mtime 轮询（非高刷动画）或打开前检测 |
| KI-009 | 低 | UI 自动化缺口 | 端到端脚本覆盖了核心数据链路与主要弹窗，但目录树拖拽排序/跨卷拖拽、行内双击重命名、卷拖拽排序、快捷键录制冲突 UI 等手势未纳入自动化脚本（后端移动逻辑有存储层测试）。 | 回归主要依赖既有测试与手动检查 | 后续补充 Playwright 拖拽/键盘事件用例 |
| KI-010 | 低 | 发行工程 | 应用图标已配置为 `build/icon.ico`（由 `build/icon.svg` 生成，多尺寸 16–256px），仍未配置 Windows 代码签名证书；SmartScreen 可能提示未知发布者。 | 品牌观感已解决；首次安装可能出现未知发布者提示 | 如需消除提示，购买并配置代码签名证书后在 `package.json` 的 `build.win` 追加签名配置并重新打包 |
| KI-011 | 低 | 功能边界 | 未实现 Word/PDF 导出、EPUB 封面图嵌入与 EPUB 2 兼容、导出模板自定义、Markdown 语法高亮、图片粘贴、备份加密、云同步、自动更新与多语言；EPUB 3 与单文件 HTML 导出已于 V1.2.0 实现；完整数据迁移（ZIP 导出、ZIP/文件夹导入）已于 V1.3.0 实现，但不提供散文件夹形式导出与按书稿/按设置项选择性导入；V1.5.0 起导出支持「书稿正文 / 章纲」两种内容；V1.6.0 起设定类型元数据与卡片排序随备份和完整数据迁移携带；V1.7.0 起导出内容升级为「书稿正文 / 大纲（卷纲 + 章纲）」。 | 无 | 如需新增须先走需求/ADR 流程（REQ-067+/FEAT-054+） |
| KI-012 | 低 | 仓库状态 | 项目已推送至公开 Gitee 仓库 `https://gitee.com/azs_A/wenhuo-writer`（`master` 分支），并创建发行版 `v1.7.0`（历史 `v1.6.0` 及更早版本保留）上传安装版与绿色便携版附件；本地保留 `.e2e/`、`.e2e-packaged/` 与历史安装包（均被 `.gitignore` 排除，不入库）。 | 不影响运行；本地磁盘仍保留旧版安装包与测试产物 | `.gitignore` 已排除 `node_modules/`、`dist/`、`release/`、测试隔离目录、书稿目录、`.sqlite/.db`、设置、备份与安装包；`npm run check:repo` 审计当前文件与 Git 历史；新版本发布前仍建议手工清理本地旧安装包 |

## 2. 文档冲突记录

按 L0 宪法要求，两份文档说法冲突时以 L0 为准并在此登记。本轮全局一致性自检发现的问题均已在交付前直接修订，当前**无未决文档冲突**：

| 编号 | 发现 | 处理 |
|---|---|---|
| DOC-CONFLICT-001 | 旧版 `docs/INDEX.md`（关卡 0 骨架）写 Tauri + WebView2、指向旧 ADR-0002 文件名 | 已重写 `docs/INDEX.md` 并统一为 Electron + ADR-0002 现名 |
| DOC-CONFLICT-002 | 早期源码文件顶部注释使用旧 REQ 编号（如 REQ-010→REQ-015、REQ-060→REQ-064）且部分组件无追溯注释 | 已按最终 REQ-001→REQ-058 / FEAT-001→FEAT-045 统一更新全部源码与测试文件头部，并补建缺失注释 |
| DOC-CONFLICT-003 | `20_技术架构.md` 一度把书架列表行高写为 68px、把 preload 描述为「校验 channel 白名单」，与代码不符 | 已按代码事实改为：列表行高 76px、卡片行高 308px；preload 仅暴露两个方法、主进程只注册固定 handle 通道 |
| DOC-CONFLICT-004 | `23_开发与构建手册.md` 初稿写打包产物未做自动化冒烟 | 已新增 `tests/smoke-packaged.cjs` 并跑通，同步更新 20/23 文档【已实现/未实现】栏 |
| DOC-CONFLICT-005 | V1.1.0 品牌升级为「文火」并新增暖色主题后，旧文档仍写三主题、默认 `ink`、默认 Electron 图标与旧安装包名 | 已同步 10/11/12/20/21/22/23/30、README、AGENTS、PROGRESS、CHANGELOG 与 `docs/INDEX.md`；旧设置键 `paper` 自动迁移为 `parchment`，无数据兼容冲突 |
| DOC-CONFLICT-006 | V1.2.0 新增紧凑章节头、卷名设置与 MD/TXT/EPUB/HTML 多格式导出后，旧文档仍写「仅全书/单卷 md/txt」「未实现 EPUB」「端到端 18 阶段」，且 FEAT-033/REQ-042 的旧导出描述会与新规则重复 | 已将导出格式/范围/选择规则收敛到 REQ-061，REQ-042 改为导出基础契约；同步 10/11/12/20/22/23/30/31、README、AGENTS、PROGRESS、KNOWN_ISSUES 与 `docs/INDEX.md`；端到端阶段数统一为 20；无未决冲突 |
| DOC-CONFLICT-007 | V1.3.0 新增完整数据导出/导入后，旧文档仍写「换电脑逐本导入」「端到端 20 阶段 / 存储 6 项」「下一功能从 REQ-062/FEAT-049 起」 | 已同步 REQ-062、FEAT-049 与 10/11/12/20/22/23/30/31、README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES 与 `docs/INDEX.md`；测试与打包口径统一为 7 项 / 21 阶段 / 4 步冒烟 / 1.3.0；无未决冲突 |
| DOC-CONFLICT-008 | 仓库公开与打包瘦身后，旧 README/台账仍写「私有仓库」「安装包 109.8MB」「目录版 368.7MB」且开发文档含本机绝对路径 | 已更新 README（公开仓库、顶部下载区、更新与修复记录）、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、23 与 `docs/INDEX.md`；本机路径改为通用表述；产物口径统一为目录版约 297.6MB、安装包 95.8MB、绿色 `.7z` 78.8MB；无未决冲突 |
| DOC-CONFLICT-009 | V1.3.1 修复安装向导自选目录自动追加 `wenhuo-writer` 子文件夹后，旧 README、下载说明、打包手册与版本台账仍写 V1.3.0 与旧附件名/哈希 | 已重渲染下载卡片并同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、23 与 `docs/INDEX.md`；产物口径统一为 `Wenhuo-Setup-1.3.1.exe`（95,800,223B）、`Wenhuo-1.3.1-Portable.7z`（78,759,744B）与新 SHA-256；无未决冲突 |
| DOC-CONFLICT-010 | V1.3.2 优化左侧目录树卷 / 章层级缩进后，旧 README 演示图、视觉规范与版本台账仍显示旧的对齐式章行与 V1.3.1 产物 | 已重采集演示写作截图、重渲染下载卡片并同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、22/23 与 `docs/INDEX.md`；产物口径统一为 `Wenhuo-Setup-1.3.2.exe`（95,799,919B）、`Wenhuo-1.3.2-Portable.7z`（78,759,011B）与新 SHA-256；无未决冲突 |
| DOC-CONFLICT-011 | V1.4.0 全面细节打磨后，旧 README 下载卡片、产物口径与文档仍写 V1.3.2；KI-005（写作页 Ctrl+N）与 KI-006（每书上次章节）已解决但清单仍标未关闭 | 已重渲染 V1.4.0 下载卡片并同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、10/11/12/22/23/30/31 与 `docs/INDEX.md`；新增 REQ-063/FEAT-050；KI-005/KI-006 标为已关闭；产物口径统一为 `Wenhuo-Setup-1.4.0.exe`（95,799,196B）、`Wenhuo-1.4.0-Portable.7z`（78,757,640B，顶层 `Wenhuo-1.4.0-Portable/`）与新 SHA-256；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改；无未决冲突 |
| DOC-CONFLICT-012 | V1.4.1 修复专注模式 Esc 与弹出层键盘逻辑后，旧 README 下载卡片与文档仍写 V1.4.0 产物；KI 清单未登记本轮键盘逻辑修复 | 已重渲染 V1.4.1 下载卡片并同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、10/11/12/20/22/23/30/31 与 `docs/INDEX.md`；新增 KI-013 并标为已关闭；产物口径统一为 `Wenhuo-Setup-1.4.1.exe`（95,799,486B）、`Wenhuo-1.4.1-Portable.7z`（78,758,100B，顶层 `Wenhuo-1.4.1-Portable/`）与新 SHA-256；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改；无未决冲突 |
| DOC-CONFLICT-013 | V1.4.2 升级四主题、书架、写作页、弹窗与提示条观感后，旧 README 演示图、下载卡片与文档仍写 V1.4.1 产物 | 已重拍炉火/暖纸演示图、重渲染 V1.4.2 下载卡片并同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、10/11/12/20/22/23/30/31 与 `docs/INDEX.md`；产物口径统一为 `Wenhuo-Setup-1.4.2.exe`（95,800,140B）、`Wenhuo-1.4.2-Portable.7z`（78,759,484B，顶层 `Wenhuo-1.4.2-Portable/`）与新 SHA-256；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改；无未决冲突 |
| DOC-CONFLICT-014 | V1.4.3 修复安装向导自选目录自动创建 `wenhuo-writer` 子目录回归后，旧 README 下载卡片与文档仍写 V1.4.2 产物 | 已重渲染 V1.4.3 下载卡片并同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、23/30/31 与 `docs/INDEX.md`；产物口径统一为 `Wenhuo-Setup-1.4.3.exe`（95,800,206B）、`Wenhuo-1.4.3-Portable.7z`（78,759,255B，顶层 `Wenhuo-1.4.3-Portable/`）与新 SHA-256；新增 KI-014 并标为已关闭；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改；无未决冲突 |
| DOC-CONFLICT-015 | V1.4.4 将安装向导目录页改为自定义 nsDialogs 页并让输入框即时显示 `wenhuo-writer` 路径后，旧 README 下载卡片、产物口径与文档仍写 V1.4.3 产物及「仅离开页时追加」口径 | 已重渲染 V1.4.4 下载卡片并同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、10/11/12/20/22/23/30/31 与 `docs/INDEX.md`；产物口径统一为 `Wenhuo-Setup-1.4.4.exe`（95,793,568B）、`Wenhuo-1.4.4-Portable.7z`（78,759,160B，顶层 `Wenhuo-1.4.4-Portable/`）与新 SHA-256；KI-014 状态补充 V1.4.4 目录页即时显示修复与实测；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改；无未决冲突 |
| DOC-CONFLICT-016 | V1.4.5 修复目录页「浏览...」按钮显示不全并重排页面后，旧 README 下载卡片、产物口径与文档仍写 V1.4.4 产物；23 文档 NSIS 选项仍写 V1.4.3 的目录页 Leave 回调读取控件 1019 旧机制 | 已重渲染 V1.4.5 下载卡片并同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、10/11/12/20/22/23/30/31 与 `docs/INDEX.md`；产物口径统一为 `Wenhuo-Setup-1.4.5.exe`（95,793,725B）、`Wenhuo-1.4.5-Portable.7z`（78,759,238B，顶层 `Wenhuo-1.4.5-Portable/`）与新 SHA-256；23 文档 NSIS 选项改为 V1.4.5 自定义 nsDialogs 目录页布局与路径规则；新增 KI-015 并标为已关闭；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改；无未决冲突 |
| DOC-CONFLICT-017 | V1.5.0 新增章纲功能并升级局部库 v2 后，旧 README、下载卡片、产品文档仍写 V1.4.5 产物与 7/7、21 阶段口径，且 21 文档 `未实现` 栏仍写「无真实 v2 迁移」 | 已重渲染 V1.5.0 下载卡片、新增章纲演示截图；同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31；新增 ADR-0007、术语表 1.2（TERM-35/36）、REQ-064/FEAT-051 与 KI-016；21 文档按 ADR-0007 更新 `05_章纲/`、v2 DDL 与迁移并关闭 KI-007；产物口径统一为 `Wenhuo-Setup-1.5.0.exe`（95,796,898B）、`Wenhuo-1.5.0-Portable.7z`（78,762,176B，顶层 `Wenhuo-1.5.0-Portable/`）与新 SHA-256；无未决冲突 |
| DOC-CONFLICT-018 | V1.6.0 新增设定卡片体系与关系图谱后，旧 README、下载卡片、产品文档与台账仍写 V1.5.0 产物与 9/9 口径；`21` 未登记 `_types.json` 与卡片 `order` | 已重渲染 V1.6.0 下载卡片、新增 3 张设定演示截图；同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31；新增 ADR-0008、术语表 1.3（TERM-37→40）、REQ-065/FEAT-052 与 KI-017；21 文档按 ADR-0008 补充 `02_设定资料/_types.json` 与卡片 `title/order` 规则（schema 未变）；产物口径统一为 `Wenhuo-Setup-1.6.0.exe`（95,813,152B）、`Wenhuo-1.6.0-Portable.7z`（78,779,808B，顶层 `Wenhuo-1.6.0-Portable/`）与新 SHA-256；无未决冲突 |
| DOC-CONFLICT-019 | V1.7.0 新增卷纲功能并升级局部库 v3 后，旧 README、下载卡片、产品文档与台账仍写 V1.6.0 产物与 10/10、29 检查点、v2 schema 口径，且导出内容文案仍为「书稿正文 / 章纲」 | 已重渲染 V1.7.0 下载卡片、新增卷纲演示截图 `volume-outline.png`；同步 README、AGENTS、PROGRESS、CHANGELOG、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31；新增 ADR-0009、术语表 1.4（TERM-41 卷纲）、REQ-066/FEAT-053 与 KI-018；21 文档按 ADR-0009 更新局部库 v3 `volume_outlines` DDL、`_卷纲.md` 与 v2→v3 迁移；产物口径统一为 `Wenhuo-Setup-1.7.0.exe`（95,815,887B）、`Wenhuo-1.7.0-Portable.7z`（78,782,541B，顶层 `Wenhuo-1.7.0-Portable/`）与新 SHA-256；无未决冲突 |

## 3. 待办优先级建议

| 优先级 | 事项 | 关联 |
|---|---|---|
| P2（验证补证） | 高刷物理显示器实测并写入验收证据 | KI-001 |
| P3（工程化） | Vite 分包消除体积警告；打包版完整端到端回归；补 UI 手势测试 | KI-004、KI-003、KI-009 |
| P3（发行） | 代码签名（应用图标已完成）、清理本地旧安装包与测试目录 | KI-010、KI-012 |

## 4. 已实现 / 未实现

| 已实现 | 未实现 |
|---|---|
| 已知问题清单建立并逐项标明级别、影响与处理状态；文档冲突记录表已建立并完成 19 项已修订项登记；KI-007（v1→v2 真实迁移测试）与 KI-015 已在 V1.5.0 关闭，V1.7.0 又新增 v1→v3 与 v2→v3 迁移测试；KI-016 为章纲功能边界，KI-017 为设定卡片与关系图谱功能边界，KI-018 为卷纲功能边界；KI-010 的应用图标部分已在 V1.1.0 完成；KI-011 的 EPUB/HTML 导出已在 V1.2.0 完成、完整数据迁移已在 V1.3.0 完成、章纲与大纲导出已在 V1.5.0 完成，V1.6.0 起设定类型与卡片排序随完整数据迁移携带，V1.7.0 起卷纲随完整数据迁移携带并可按大纲合并导出；安装向导与目录树缩进系列（KI-013/014/015）已完成并实测；KI-012 的仓库整理在 V1.3.0 完成（仓库公开、发行版附件上传、`check:repo` 审计通过），V1.7.0 更新发行版附件；自检报告见本轮交付说明。 | KI-001 → KI-004、KI-008、KI-009、KI-011、KI-016、KI-017、KI-018 未彻底关闭（属已知折衷/优化/补证/功能边界项），KI-010 仅余代码签名；KI-012 仅余本地旧产物清理；均不阻断 V1.7.0 使用；未接入外部 issue 跟踪系统。 |