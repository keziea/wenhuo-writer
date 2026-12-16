# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-16 |
| 当前版本 | 文火 V1.4.4（`package.json`：`1.4.4`） |
| 当前阶段 | V1.4.4 安装向导目录页即时显示修复：默认目录页替换为自定义 nsDialogs 目录页，选择父目录后输入框立刻显示追加 `wenhuo-writer` 后的完整路径；真实图形安装向导验证完整落盘与卸载清理；代码、测试、文档、双形态打包与 Gitee 发行版同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-063 | 63 | 63 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-062 为 V1.3.0 完整数据导出与导入；REQ-063 为 V1.4.0 全面细节打磨与输入安全；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-050 | 50 | 50 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条；FEAT-050 为 V1.4.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-051 起、新增需求从 REQ-064 起登记 |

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

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md` | 已完成（V1.4.4 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（行数与版本已重算） |
| L0 | `00_项目宪法.md`、`01_术语表.md`、`ADR-0001` → `ADR-0006` | 已完成（本版未改动） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（版本号同步 V1.4.4，需求与功能编号沿用 REQ-063 / FEAT-050） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（版本与产物口径同步 V1.4.4，21 未改动） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（版本号与安装向导说明同步 V1.4.4） |

## 4. 验证记录（本轮 V1.4.4 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 真实图形安装向导（即时显示） | 启动 `release\Wenhuo-Setup-1.4.4.exe`，从「安装选项」下一步进入自定义目录页，点「浏览...」选择父目录 `C:\Users\miracle` 并确定 | 目录页标题「选择安装位置」、副标题「选择 文火 要安装到的文件夹。」、初始输入框 `C:\Users\miracle\AppData\Local\Programs\wenhuo-writer`；选择父目录后输入框**即时**显示 `C:\Users\miracle\wenhuo-writer` | 图形向导操作记录（omni_device_use）、辅助功能树读数 |
| 真实图形安装向导（落盘与卸载） | 将输入框改为临时父目录 `...\Temp\wh-live-test\Apps`，点「安装(I)」，完成后取消勾选运行并点「完成(F)」 | 文件完整落在 `...\Apps\wenhuo-writer`（含 `文火.exe` 204,570,112B、`resources`、`locales`、`Uninstall 文火.exe`），桌面 `文火.lnk` 与开始菜单 `文火.lnk` 正常创建；`/currentuser /S` 静默卸载后安装目录与两处快捷方式均清除，临时目录与诊断安装器已删除 | 文件系统核对、卸载后路径检查 |
| 路径规范化单测 | `WenhuoEnsureSubdir` 8 组静默测试（`E:\`、`E:\Apps`、末尾反斜杠、已含 `wenhuo-writer`、大小写、前缀相似目录与子目录等） | 8/8 通过（本版保留未改） | 诊断安装器日志 |
| 存储层测试 | `node --test tests\storage.test.cjs` | 7/7 通过（`appVersion` 夹具同步 1.4.4） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 21 阶段 `ALL PASSED`，页面错误 0（版本断言 1.4.4） | `.e2e\*.png`、`.e2e\full-data.zip` |
| 安装包打包 | `npm run dist`（镜像变量 + `nsis.include=build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.4.4.exe`（95,793,568B，约 95.8MB，SHA-256 `b6c94f2d67211f348804d4735b0627e1880409d3b846ab79d48d164fe07bcac7`） | `release\` |
| 绿色便携包 | `release\portable-stage-144\Wenhuo-1.4.4-Portable`（复制自 `win-unpacked`，去 `debug.log`），在父目录以 7z 最高压缩 | 生成 `release\Wenhuo-1.4.4-Portable.7z`（78,759,160B，约 78.8MB，顶层目录 `Wenhuo-1.4.4-Portable/`，SHA-256 `a6553d7661e83b523fda76120d700acf8e7307906f2c06f3eb834718ea25c942`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 4 步 `ALL PASSED`（使用 `release\win-unpacked\文火.exe`，版本断言 1.4.4） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.4.4](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.4.4) | 安装版与绿色版附件上传成功，匿名直链 HTTP 200；仓库 `private=false` | 发行版附件 `Wenhuo-Setup-1.4.4.exe`、`Wenhuo-1.4.4-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；历史 `1.1.0`–`1.4.3` 安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.4.4.exe` 与 `Wenhuo-1.4.4-Portable.7z`；`release\win-unpacked` 目录版 312,177,086B（约 297.7MB）。

## 5. 本轮改动摘要（2026-12-16，V1.4.4）

1. 根因定位：electron-builder 默认 `MUI_PAGE_DIRECTORY` 为 `PageEx directory`，没有可靠时机在浏览选完父目录后即时刷新输入框；此前 V1.4.3 虽在离开目录页时正确追加子目录，但框内不会立刻变化，不符合作者「选完位置框里马上显示 wenhuo-writer」的要求。
2. 修复实现：`build/installer.nsh` 在顶部 `!undef allowToChangeInstallationDirectory` 跳过默认目录页，定义 `customPageAfterChangeDir` 插入 `Page custom WenhuoDirectoryCreate WenhuoDirectoryLeave` 并设置 `instFilesPre`；自定义页用 `nsDialogs::Create 1018`、`${NSD_CreateDirRequest}`、`${NSD_CreateBrowseButton}` 构建，`WenhuoDirectoryBrowse` 通过 `nsDialogs::SelectFolderDialog` 选父目录后立即 `WenhuoEnsureSubdir` 并 `${NSD_SetText} $WenhuoDirEdit`；`WenhuoDirectoryChanged` 仅对手动输入恰好为 `X:\` 时补全，`WenhuoDirectoryLeave` 规范化输入框文本写回 `$INSTDIR`。
3. 真实验证：V1.4.4 图形安装器实测选 `C:\Users\miracle` 后框内即时显示 `C:\Users\miracle\wenhuo-writer`；安装到 `...\Temp\wh-live-test\Apps` 后完整落在 `...\Apps\wenhuo-writer`，快捷方式创建正常；静默卸载后目录与快捷方式清理干净，临时测试目录与诊断安装器已删除。
4. 回归与发布：`node --test tests\storage.test.cjs` 7/7、`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误）、`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`、`npm run check:repo` 输出 `PASS`；安装版与绿色便携版生成并上传 Gitee 发行版 `v1.4.4`。
5. 文档与素材：重渲染 V1.4.4 下载卡片；README、CHANGELOG、AGENTS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/22/23/30/31 同步；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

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

## 7. 下一步

| 优先级 | 事项 | 关联 |
|---|---|---|
| 低（验证补证） | 在 165Hz / 240Hz 物理显示器上按 REQ-050 口径人工实测并记录帧时间 | KI-001 |
| 低（体验） | Vite 分包消除体积警告；EPUB 封面嵌入；按需增加散文件夹导出与选择性导入 | KI-004、KI-011 |
| 低（工程化） | 补充目录树拖拽/重命名等 UI 手势自动化用例；打包版完整端到端回归 | KI-003、KI-009 |
| 低（发行） | 配置 Windows 代码签名证书；每次更新与修复同步写入 README「更新与修复记录」并上传新版发行版附件 | KI-010 |
| 中（后续版本） | 如需继续迭代 V1.5：先登记 REQ-064+/FEAT-051+ 与路线图章节，再按发布门禁推进 | 12_版本路线图 |