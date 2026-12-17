# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-17 |
| 当前版本 | 文火 V1.5.0（`package.json`：`1.5.0`） |
| 当前阶段 | V1.5.0 章纲（每章独立大纲）与大纲导出：编辑器新增「章纲」视图；独立 `05_章纲/` Markdown；局部库 v2 新增 `chapter_outlines` 索引并自动备份迁移；导出弹窗支持「书稿正文 / 章纲」与 MD/TXT/HTML/EPUB 大纲；完整数据迁移自动携带章纲；代码、回归、文档、双形态打包与 Gitee 发行版同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-064 | 64 | 64 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-064 为 V1.5.0 章纲与大纲导出；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-051 | 51 | 51 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条；FEAT-051 为 V1.5.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-052 起、新增需求从 REQ-065 起登记 |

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
| V1.3 | FEAT-049：完整数据 ZIP 导出、ZIP/解压文件夹导入、路径安全校验、同编号跳过、设置恢复；V1.3.1 安装向导自动创建 `wenhuo-writer` 子文件夹；V1.3.2 目录树卷章层级缩进 13px + 导轨 | 已完成，已并入 V1.4.0 | 构建 + 存储测试 7/7 + 端到端 21 阶段 + NSIS 路径规范化 8 组测试 + 打包冒烟 + Gitee 发行版附件验证 |
| V1.4.0 | FEAT-050：全局 Ctrl+N 开新书、每书上次章节记忆（本机 localStorage）、默认目录恢复按钮、输入法组合态保护、多层弹窗 Esc 栈、单条底部提示、引用切换、移动/书稿信息/快照交互修复、导出弹窗加宽；`Wenhuo-Setup-1.4.0.exe` 与 `Wenhuo-1.4.0-Portable.7z` | 已完成 | 构建 + 存储测试 7/7 + 端到端 21 阶段（含 3b2/3b3/双层弹窗 Esc/17 上次章节断言）+ 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.4.1 | 专注模式 Esc 捕获修复（ProseMirror 拦截问题）、弹窗/菜单 Esc 层级、专注模式开新书同步退出原生全屏、开新书创建中禁用 Esc 关闭；`Wenhuo-Setup-1.4.1.exe` 与 `Wenhuo-1.4.1-Portable.7z` | 已完成 | 构建 + 存储测试 7/7 + 端到端 21 阶段（13b 正文内 Esc / 快捷键进入 / 原生全屏断言）+ 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.4.2 | 界面观感与动效流畅度升级：炉火与四主题层次/暖光、书架顶栏与书卡悬停、写作页渐变章节头/侧栏/选中态/毛玻璃状态栏、弹窗与提示条、统一轻抬缓动；`Wenhuo-Setup-1.4.2.exe` 与 `Wenhuo-1.4.2-Portable.7z` | 已完成 | 构建 + 存储测试 7/7 + 端到端 21 阶段 + 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.4.3 | 安装向导回归修复：`WenhuoDirectoryLeave` 改为直接规范化 `$INSTDIR` 并写回目录控件 1019，修复旧版 `GetWindowText` 返回空串导致路径被清空；真实图形安装实测 `E:\Apps` → `E:\Apps\wenhuo-writer`；`Wenhuo-Setup-1.4.3.exe` 与 `Wenhuo-1.4.3-Portable.7z` | 已完成 | 真实图形安装向导实测 + 卸载清理验证 + 存储测试 7/7 + 端到端 21 阶段 + 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.4.4 | 安装向导目录页即时显示：`!undef allowToChangeInstallationDirectory` 跳过默认目录页，`customPageAfterChangeDir` 插入自定义 nsDialogs 目录页；浏览选父目录后输入框立刻显示 `父目录\wenhuo-writer`，手动盘符根即时补全，离开页与 `instFilesPre` 兜底规范化；`Wenhuo-Setup-1.4.4.exe` 与 `Wenhuo-1.4.4-Portable.7z` | 已完成 | 真实图形安装向导实测（框内即时显示 + 完整落盘 + 卸载清理）+ 存储测试 7/7 + 端到端 21 阶段 + 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.4.5 | 目录页视觉与逻辑修复：浏览按钮完整显示「浏览...」、重排页面；`Wenhuo-Setup-1.4.5.exe` 与 `Wenhuo-1.4.5-Portable.7z` | 已完成 | 最终安装包真实图形向导实测 + 存储测试 7/7 + 端到端 21 阶段 + 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.5.0 | FEAT-051：章纲（每章独立大纲，`05_章纲/` 独立 Markdown、局部库 v2 `chapter_outlines` 索引与旧库自动备份迁移、编辑器三视图「轻预览 / 源码 / 章纲」、提示词胶囊、侧栏已写标记、大纲按整书/按卷/按章合并导出 MD/TXT/HTML/EPUB、移动/复制/删除/备份/完整数据迁移携带）；`Wenhuo-Setup-1.5.0.exe` 与 `Wenhuo-1.5.0-Portable.7z` | 已完成 | 构建 + 存储测试 9/9 + 端到端 29 个检查点 + 打包冒烟 4 步 + 仓库审计 + Gitee 发行版附件验证 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.5.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（行数与版本已重算） |
| L0 | `00_项目宪法.md`、`01_术语表.md`、`ADR-0001` → `ADR-0007` | 已完成（术语表升 1.2 增 TERM-35/36；新增 ADR-0007；宪法正文未改） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（版本号同步 V1.5.0，新增 REQ-064 / FEAT-051） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（版本与产物口径同步 V1.5.0；21 按 ADR-0007 加入 `05_章纲/` 目录与 v2 DDL/迁移） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（版本号、章纲与大纲导出说明同步 V1.5.0） |

## 4. 验证记录（本轮 V1.5.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，127 modules transformed | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 9/9 通过（新增章纲读写/导出/联动、旧 v1 库迁移到 v2） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 29 个检查点 `ALL PASSED`，页面错误 0（版本断言 1.5.0；新增 17b 章纲与 17c 大纲导出，21 完整数据包含 `05_章纲/`） | `.e2e\*.png`、`.e2e\export-outline.md`、`.e2e\full-data.zip` |
| 免安装目录版 | `npm run build` | 生成 `release\win-unpacked\文火.exe`，目录 312,197,802B（约 297.7MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.5.0.exe`（95,796,898B，约 95.8MB，SHA-256 `5de7dc7e371c6e56a8f3d9d081b7a830cd68bf7c3cced27384064cda0a85b9ea`） | `release\` |
| 绿色便携包 | `release\portable-stage-150\Wenhuo-1.5.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），在父目录以 7zr 最高压缩 | 生成 `release\Wenhuo-1.5.0-Portable.7z`（78,762,176B，约 78.8MB，顶层目录 `Wenhuo-1.5.0-Portable/`，SHA-256 `98e6f0adb0e248055c845b28f67e755bfa19f15b5570304b2d86b98bd7f446fe`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 4 步 `ALL PASSED`（版本断言 1.5.0） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.5.0](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.5.0) | 安装版与绿色版附件上传成功，匿名直链 HTTP 200；仓库 `private=false` | 发行版附件 `Wenhuo-Setup-1.5.0.exe`、`Wenhuo-1.5.0-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.5.0.exe` 与 `Wenhuo-1.5.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-17，V1.5.0）

1. 设计与规范：新增 `ADR-0007-章纲独立Markdown与05章纲目录.md`（背景、备选、选择、影响面、回滚），`01_术语表.md` 升 1.2 新增 TERM-35「章纲」、TERM-36「大纲导出」，固定视图文案为「轻预览 / 源码 / 章纲 / 专注」；`00_项目宪法.md` 未改。
2. 存储与迁移：`bookStore.cjs` 新增 `05_章纲` 目录结构、`_outlineRelFor`、`readOutline`/`saveOutline`、移动/复制/彻底删除/状态字段联动；`db.cjs` 局部库 `BOOK_SCHEMA_VERSION=2` 新增 `chapter_outlines(chapter_id, word_count, updated_at)` 与 `idx_outlines_updated` 迁移，旧 v1 库先备份再迁移补行；`library.cjs` 新增章纲包装与 `buildExport({content:'outline'})` 大纲导出（MD/TXT/HTML/EPUB）；`main.cjs`/`preload.cjs` 新增 `chapters:readOutline`/`chapters:saveOutline`/`chapter:outline-save-sync`。
3. 前端：`src/stores/app.ts` 维护章纲内容、字数、保存状态与 `pendingOutline`，700ms 防抖与 `flushOutlineSave` 串行落盘；`EditorPane.vue` 新增章纲视图（`.outline-view`、`.outline-badge`、提示词胶囊、`textarea.outline-input`、状态栏章纲与保存状态）；`WriterView.vue` 顶部视图分段加「章纲」、导出 aria-label 改为「导出书稿与章纲」、关窗同步保存章纲；`SidebarTree.vue` 已写章纲标记 `.row-outline-mark`；`ExportModal.vue` 新增「导出内容：书稿正文 / 章纲」两卡与按 content 切换的范围/章纲统计/无章纲置灰。
4. 回归与发布：`node --test tests\storage.test.cjs` 9/9、`node tests\e2e.cjs` 29 个检查点 `ALL PASSED`（0 页面错误）、`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`、`npm run check:repo` 输出 `PASS`；安装版与绿色便携版生成并上传 Gitee 发行版 `v1.5.0`。
5. 文档与素材：重渲染 V1.5.0 下载卡片、新增章纲演示截图 `docs/assets/readme/outline.png`；README、CHANGELOG、AGENTS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31 同步。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| 打包瘦身与双形态下载（安装版 / 绿色便携版） | 已完成（V1.4.0 起 95.8MB `.exe` + 78.8MB `.7z`） |
| README 重做与公开仓库清洁审计 | 已完成（顶部下载区 + 界面展示 + 更新/修复记录；`npm run check:repo` 通过） |
| 安装向导自选目录自动创建 `wenhuo-writer` 子文件夹 | 已完成（V1.3.1） |
| 左侧目录树卷 / 章层级缩进优化 | 已完成（V1.3.2） |
| 全面细节扫描与优化升级（V1.4.0） | 已完成（全局开新书、上次章节、输入法保护、弹窗栈、单条提示、引用切换、移动/快照/书稿信息修复、导出弹窗加宽；已打包并上传 Gitee） |
| 专注模式 Esc 与弹出层键盘逻辑修复（V1.4.1） | 已完成（ProseMirror 正文内 Esc、弹窗/右键菜单 Esc 层级、专注中开新书退出原生全屏、开新书创建态禁用 Esc；已打包并上传 Gitee） |
| 界面观感与动效流畅度全面升级（V1.4.2） | 已完成（炉火/暖纸/玄墨/雾白层次与暖光、书架书卡悬停、写作页渐变章节头与侧栏、毛玻璃状态栏/提示条、统一轻抬缓动与淡入；已打包并上传 Gitee） |
| 安装向导自动创建 `wenhuo-writer` 子目录回归修复（V1.4.3） | 已完成（`WenhuoDirectoryLeave` 改为直接规范化 `$INSTDIR` 并写回目录控件；真实图形安装器实测 `...\Apps` → `...\Apps\wenhuo-writer`，卸载清理干净；已打包并上传 Gitee） |
| 安装向导目录页即时显示 `wenhuo-writer` 路径（V1.4.4） | 已完成（自定义 nsDialogs 目录页，浏览选父目录后输入框立即刷新；真实图形向导实测 `C:\Users\miracle` → 框内即时显示 `C:\Users\miracle\wenhuo-writer`，安装落盘 `...\Apps\wenhuo-writer`，卸载清理干净；已打包并上传 Gitee） |
| 安装向导目录页「浏览...」按钮完整显示与视觉/逻辑全面优化（V1.4.5） | 已完成（重排目录页布局，按钮 58u 完整显示并与输入框对齐；补强 `/` 斜杠路径、`E:/` 即时补全、浏览起点父目录与空输入回退；真实图形向导实测通过并已打包上传 Gitee） |
| 新增章纲（每章独立大纲）与大纲导出（V1.5.0） | 已完成（独立 `05_章纲/` Markdown、局部库 v2 迁移与 `chapter_outlines` 索引、编辑器「轻预览 / 源码 / 章纲」三视图、提示词胶囊、侧栏标记、大纲按整书/按卷/按章合并导出 MD/TXT/HTML/EPUB、备份与完整数据迁移携带；存储 9/9、端到端 29 检查点、打包冒烟 4 步、仓库审计通过并已打包上传 Gitee） |

## 7. 下一步

| 优先级 | 事项 | 关联 |
|---|---|---|
| 低（验证补证） | 在 165Hz / 240Hz 物理显示器上按 REQ-050 口径人工实测并记录帧时间 | KI-001 |
| 低（体验） | Vite 分包消除体积警告；EPUB 封面嵌入；按需增加散文件夹导出与选择性导入 | KI-004、KI-011 |
| 低（工程化） | 补充目录树拖拽/重命名等 UI 手势自动化用例；打包版完整端到端回归 | KI-003、KI-009 |
| 低（发行） | 配置 Windows 代码签名证书；每次更新与修复同步写入 README「更新与修复记录」并上传新版发行版附件 | KI-010 |
| 中（后续版本） | 如需继续迭代 V1.6：先登记 REQ-065+/FEAT-052+ 与路线图章节，再按发布门禁推进 | 12_版本路线图 |