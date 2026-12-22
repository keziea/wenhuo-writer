# CHANGELOG_ARCHIVE.md
本文件归档文火 1.4.3 及更早版本的完整变更记录；1.4.4 起的最新变更见 [CHANGELOG.md](CHANGELOG.md)。格式参考 Keep a Changelog；版本号遵循语义化版本。

## [1.4.3] — 2026-12-16
安装向导目录回归修复。修复 Windows NSIS 安装器在自选安装位置后未把 `wenhuo-writer` 子目录正确写入安装路径的问题；不改动应用数据、数据结构与界面。


- **安装目录回调读取控件失败**：`build/installer.nsh` 原 `WenhuoDirectoryLeave` 通过 `GetWindowText` 读取目录页输入框（控件 1019），实际返回空串，导致 `SendMessage` 写入空路径、`StrCpy $INSTDIR` 把安装目录清空。新版在目录页 `Leave` 时直接检查并规范化 NSIS 已写入的 `$INSTDIR`，再通过 `WM_SETTEXT` 把完整路径同步回输入框，不再依赖读取控件文本。
- **路径规范化保留**：`WenhuoEnsureSubdir` 继续处理盘符根（`E:\` → `E:\wenhuo-writer`）、普通目录（`E:\Apps` → `E:\Apps\wenhuo-writer`）、末尾反斜杠、大小写不敏感与已在 `wenhuo-writer` 内不重复追加，并避免把 `wenhuo-writer-old` 误判为已包含子目录；electron-builder 自带 `instFilesPre` 继续兜底。

### 验证

- **真实图形安装向导实测**：启动 `Wenhuo-Setup-1.4.3.exe` 走完整安装流程，目录页填入临时父目录 `...\Temp\wh-real-test\Apps`，完成安装后文件落在 `...\Apps\wenhuo-writer`（含 `文火.exe`、`resources`、`locales`、`Uninstall 文火.exe`），桌面快捷方式 `文火.lnk` 与开始菜单 `文火.lnk` 正常创建；随后以 `/currentuser /S` 静默卸载，安装目录、快捷方式与开始菜单项均清理干净（临时测试目录已删除）。
- `node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.4.3）；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.4.3` 两个附件匿名直链 HTTP 200。
- 版本与产物：`package.json` / `package-lock.json` 升至 `1.4.3`；`Wenhuo-Setup-1.4.3.exe`（95,800,206 B，SHA-256 `e8209fbf2b05e95510f3f587917af02122f8962bab122f0aae3aa694138cd3d6`）、`Wenhuo-1.4.3-Portable.7z`（78,759,255 B，顶层 `Wenhuo-1.4.3-Portable/`，SHA-256 `957a3e155837a8ef2f400287e3efc8529d526fd14c1fd6b2a2d288d4e3369ba5`）；`release\win-unpacked` 目录版 312,177,086 B。
- **文档与素材**：重渲染 V1.4.3 下载卡片（`docs/assets/readme/download-setup.png`、`download-portable.png`）；README、AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/22/23/30/31 版本与产物口径同步；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

> 更早版本（1.4.2 及以前）的完整变更记录见 [CHANGELOG_ARCHIVE.md](CHANGELOG_ARCHIVE.md)。

## [1.4.0] — 2026-12-16

全面细节扫描与体验打磨（REQ-063 / FEAT-050）。修复多个交互死角与弹窗、输入法、提示条问题，不改动任何数据结构、不新增联网或 AI 能力。

### 新增

- **写作页全局开新书**：`WriterView.vue` 接管 `new-book` 快捷键并挂载 `NewBookModal`，在写作页按 `Ctrl+N` 可直接开新书，取消或 Esc 不丢当前书稿；`shortcuts.ts` 将「开新书」归入「全局」分组。
- **记住每本书上次章节**：`stores/app.ts` 用本机 `localStorage`（键前缀 `wenhuo:last-chapter:`，每书独立）记住最后成功载入的章节，`openBookById` 优先回到该章；不存在时回退第一章。仅用于界面恢复，不写入书稿数据与导出包（`21_数据结构与文件规范.md` 未改）。
- **默认书稿目录可恢复**：`SettingsModal.vue` 通用页新增「恢复默认」按钮，一键清除自定义默认目录，留空沿用系统目录。

### 修复

- **多层弹窗 Esc 连关**：新增 `src/utils/modalStack.ts` 全局弹窗栈；`Modal.vue` 只让栈顶响应 `Esc`、遮罩点击与 Tab 焦点陷阱，并自动聚焦弹窗面板、关闭时归还焦点。快照弹窗叠加确认框时按一次 `Esc` 仅关闭确认框。
- **中文输入法误触发**：章节名 / 卷名 / 书稿名 / 书稿信息 / 设定卡标题 / 检索输入等所有回车提交逻辑均判断 `isComposing` 与 `keyCode === 229`，选词回车不再误提交；`normalizeShortcutEvent` 与全局键盘监听在输入法组合期间直接忽略组合键。
- **收尾提示缺失与死代码**：`ShelfView.vue` 修正 `BookMetaModal` 保存事件绑定为 `onMetaSaved`，书稿信息保存后恢复「书稿信息已更新」提示并删除死函数 `onMetaChanged`；移除 `SettingsModal.vue` 无意义的 `onKeydownWhileOpen` 空监听。
- **卡片/列表嵌套按钮键盘冲突**：`BookCard.vue` / `BookRow.vue` 书稿打开快捷键改为 `.self`，焦点在「更多」按钮上按回车或空格不再同时打开书稿。
- **右键菜单监听泄漏**：`ContextMenu.vue` 去掉延时挂载，改为 `nextTick` 后挂载并用 `disposed` 守卫，快速卸载不再残留全局 `mousedown/keydown` 监听。
- **移动弹窗误提交**：`MoveChapterModal.vue` 默认停在章节当前位置（同卷时不再默认跳到末尾）、`MoveVolumeModal.vue` 与章节移动在位置未改变时禁用确认按钮并给出原因提示。

### 优化

- **提示条不堆叠、不挡标题**：`stores/toast.ts` 改为同一时刻只显示最新一条并清除旧计时器；`ToastStack.vue` 固定底部居中、缩短进入位移，点击可关闭，连续导出不再遮住弹窗标题、结果区与按钮。
- **弹窗与排版**：导出弹窗改为 `wide` 尺寸，三范围卡片与四格式卡片更舒展；快照空态指引改为指向弹窗上方实际按钮；无法创建快照时按钮带原因提示；快照条目由嵌套按钮改为可键盘操作的 `div[role=button]` 加独立按钮。
- **编辑细节**：`EditorPane.vue` 的「引用」支持再次点击取消引用（`lift`）；章节 / 卷 / 书稿信息 / 开新书输入框支持输入法安全的回车提交；写作页工具栏按钮悬停提示统一按当前自定义快捷键生成。

### 变更

- 版本与测试：`package.json` / `package-lock.json` 升至 `1.4.0`；`tests/e2e.cjs`、`tests/smoke-packaged.cjs` 版本断言与 `tests/storage.test.cjs` 的 `appVersion` 夹具升至 `1.4.0`；`tests/e2e.cjs` 新增 3b3（写作页 Ctrl+N 开新书并取消）、8 步骤（双层弹窗 Esc 只关最上层）、17 步骤（重启回到上次章节）断言。
- 双形态产物：`release\Wenhuo-Setup-1.4.0.exe`（95,799,196 B，SHA-256 `5cb72afcf0a0a2268dc8a1560ede50aea1e28c2dce2ec4e77a08909f825b893e`）；`release\Wenhuo-1.4.0-Portable.7z`（78,757,640 B，顶层目录 `Wenhuo-1.4.0-Portable/`，SHA-256 `8b838a2b95b95bd68a3766e1812ab4bc46ae202008d192c042d821db613f9716`）；`release\win-unpacked` 目录版 312,171,158 B（约 297.7MB）。
- README 与文档：重新渲染 V1.4.0 下载卡片（`docs/assets/readme/download-setup.png`、`download-portable.png`）；README 更新全部下载直链、文件名、大小、SHA-256 与「更新与修复记录」V1.4.0 条目；新增 REQ-063 / FEAT-050 并同步 AGENTS、PROGRESS、KNOWN_ISSUES、docs/INDEX、10/11/12/22/23/30/31 文档；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。
- 发布：公开 Gitee 仓库创建发行版 `v1.4.0` 并上传 `Wenhuo-Setup-1.4.0.exe` 与 `Wenhuo-1.4.0-Portable.7z`，保留历史发行版；`npm run check:repo` 通过，仓库只含软件源码、文档与虚构演示素材。

### 验证

- `npm run build:renderer`（`vite build`）成功；`node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误，含 3b3 / 双层弹窗 Esc / 17 上次章节断言）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.4.0）；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.4.0` 两个附件匿名直链 HTTP 200。

### 安全

- 不新增 AI、联网、遥测或自动更新能力；不修改数据库表结构、书稿目录规范与 `schema_version`；上次章节仅存本机 renderer `localStorage`，不进入书稿数据或完整数据 ZIP；公开仓库仍只含软件源码、文档与虚构演示素材。

## [1.3.2] — 2026-12-16

左侧目录树卷 / 章层级优化。章行相对卷行向右缩进 13px，并配左侧层级导轨，让「章属于哪一卷」一眼可辨。

### 修复

- **卷章层级不够直观**：`src/components/SidebarTree.vue` 中 `.chapter-row` 的 `padding-left` 由 `28px` 调整为 `42px`，使章行文字相对卷行向右缩进 13px（原为对齐）；层级导轨 `.chapter-rail` 由 `left: 16px` 调整为 `left: 24px`（选中态 `left: 23.5px`），与缩进后的章名保持 18px 间距。侧栏 266px 宽度、36px 虚拟滚动行高与长标题省略逻辑均不变。
- **回归保护**：`tests/e2e.cjs` 在 3b 步骤后新增 `3b2` 目录层级断言，校验章行相对卷行缩进在 8–20px 之间且章行文字与导轨间距不小于 8px。

### 变更

- 版本与打包：`package.json` / `package-lock.json` 升至 `1.3.2`；`tests/e2e.cjs`、`tests/smoke-packaged.cjs` 版本断言与 `tests/storage.test.cjs` 的 `appVersion` 夹具升至 `1.3.2`；重新生成 `release\win-unpacked`、`release\Wenhuo-Setup-1.3.2.exe`（95,799,919 B，SHA-256 `76ca6ab7f87fca2079e333a434dd0aaf038929019e309f8f6cc8107a36df3f76`）与绿色便携包 `release\Wenhuo-1.3.2-Portable.7z`（78,759,011 B，顶层目录 `文火-1.3.2-绿色版/`，SHA-256 `cf8dc9f47b1daa592238fb9eb4e04a76fc1923d28abaf05eb048838803bc3b49`）。
- README 同步：首屏下载卡片重新渲染为 V1.3.2（`docs/assets/readme/download-setup.png`、`download-portable.png`），下载卡片/文字直链/发行版链接/文件名/哈希全部改为 1.3.2，并在「更新与修复记录」置顶新增 V1.3.2 条目；演示写作截图重新采集，展示新的目录缩进。
- 文档同步：`AGENTS.md`、`PROGRESS.md`、`KNOWN_ISSUES.md`、`docs/INDEX.md`、`docs/L2_实现/22_视觉与交互规范.md`、`docs/L2_实现/23_开发与构建手册.md` 与其余规格/使用文档头部版本号同步至 V1.3.2；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。
- 发布：在公开 Gitee 仓库创建发行版 `v1.3.2` 并上传 `Wenhuo-Setup-1.3.2.exe` 与 `Wenhuo-1.3.2-Portable.7z`，保留历史发行版 `v1.3.1`。

### 验证

- `npx vite build` 成功；`node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误，版本断言 1.3.2，目录缩进 13px 断言通过）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.3.2）；`npm run check:repo` 输出 `PASS`；Gitee 发行版 `v1.3.2` 两个附件匿名直链 HTTP 200。

### 安全

- 不新增 AI、联网、遥测或自动更新能力；仅调整目录树样式与测试断言，不涉及数据存储格式；公开仓库仍只含软件源码、文档与虚构演示素材。

## [1.3.1] — 2026-12-16

Windows 安装向导安装目录规范化修复。用户自选安装位置后自动在所选目录内创建 `wenhuo-writer` 子文件夹并安装到该目录。

### 修复

- **安装目录自动追加项目名子目录**：新增 `build/installer.nsh` 并在 `package.json` 的 `build.nsis.include` 中挂载。安装向导目录页点击「下一步」时，`WenhuoDirectoryLeave` 读取目录输入框（控件 ID 1019），调用 `WenhuoEnsureSubdir` 规范化路径后写回：选择 `E:\` → `E:\wenhuo-writer`，选择 `E:\Apps` 或 `E:\Apps\` → `E:\Apps\wenhuo-writer`；已位于 `wenhuo-writer` 目录（含默认目录、大小写差异）时不重复追加；保留盘符根目录，不误改 `E:\wenhuo-writer-old` 这类前缀相同目录。electron-builder 内置 `instFilesPre` 的 `${APP_FILENAME}` 校验继续作为第二道兜底。
- **NSIS 脚本兼容性**：当前 NSIS 3.0.4.1 不提供 `ControlGetText` / `ControlSetText` 指令，改用 `System::Call 'user32::GetWindowText(p r1, t.r2, i 1024)'` 读取目录输入框，并用 `SendMessage $R1 0x000C 0 "STR:$2"`（`WM_SETTEXT`）写回，与 NSIS 自带 `nsDialogs.nsh` 的读写方式一致。
- **路径规范化验证**：新增临时 NSIS 静默测试脚本（不进入仓库）验证 8 组路径：`E:\`、`E:\Apps`、`E:\Apps\`、`E:\Apps\wenhuo-writer`、`E:\Apps\wenhuo-writer\`、`e:\apps\WENHUO-WRITER`、`E:\wenhuo-writer-old`、`E:\Apps\wenhuo-writer\sub`，结果全部符合预期。

### 变更

- 版本与打包：`package.json` / `package-lock.json` 升至 `1.3.1`；`tests/e2e.cjs`、`tests/smoke-packaged.cjs` 与 `tests/storage.test.cjs` 的 `appVersion` 断言/夹具升至 `1.3.1`；`package.json` 的 `build.nsis` 新增 `"include": "build/installer.nsh"`；重新生成 `release\win-unpacked`、`release\Wenhuo-Setup-1.3.1.exe`（95,800,223 B，SHA-256 `1c2fc8bf35d199506f82e1be5f8a1003f1df5bf9fe87f4e8aaee447da2458a40`）与绿色便携包 `release\Wenhuo-1.3.1-Portable.7z`（78,759,744 B，顶层目录 `文火-1.3.1-绿色版/`，SHA-256 `fbaf76736143f230dd1544161d8398838d87253117435b307cb6949235c62ab1`）。
- README 同步：首屏下载卡片重新渲染为 V1.3.1（`docs/assets/readme/download-setup.png`、`download-portable.png`），下载卡片/文字直链/发行版链接/文件名/哈希全部改为 1.3.1，并在「更新与修复记录」置顶新增 V1.3.1 条目；安装版说明补充「自动创建 `wenhuo-writer` 子文件夹」。
- 文档同步：`AGENTS.md`、`PROGRESS.md`、`KNOWN_ISSUES.md`、`docs/INDEX.md`、`docs/L2_实现/23_开发与构建手册.md` 与其余规格/使用文档头部版本号同步至 V1.3.1；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。
- 发布：在公开 Gitee 仓库创建发行版 `v1.3.1` 并上传 `Wenhuo-Setup-1.3.1.exe` 与 `Wenhuo-1.3.1-Portable.7z`，保留历史发行版 `v1.3.0`。

### 验证

- `npx vite build` 成功；`node --test tests\storage.test.cjs` 7/7 通过；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（0 页面错误，版本断言 1.3.1）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.3.1）；`npm run check:repo` 输出 `PASS`；NSIS 自定义路径规范化 8 组测试全部通过；Gitee 发行版 `v1.3.1` 两个附件匿名直链 HTTP 200。

### 安全

- 不新增 AI、联网、遥测或自动更新能力；自定义安装脚本只操作安装向导目录输入框与 `$INSTDIR`，不写注册表额外键、不访问网络、不包含任何用户书稿或数据；公开仓库仍只含软件源码、文档与虚构演示素材。

## [1.3.0] — 2026-12-16

完整数据导出与导入（换机 / 重装 / 刷机恢复）。新增 REQ-062 与 FEAT-049，版本路线图新增 V1.3。

### 新增

- **完整数据 ZIP 导出（REQ-062 / FEAT-049）**：`electron/services/library.cjs` 新增 `exportAllData(destPath, options)`，遍历全局书稿注册表，把全部可读取书稿的完整书稿文件夹（`01_正文`、`02_设定资料`、`03_灵感碎片池`、`04_导出备份/版本快照`、`.meta/book.sqlite`、封面）与 `settings.json` 打包为 `文火完整数据-<UTC 时间戳>.zip`；根目录 `manifest.json` 记录 `kind=wenhuo-full-backup`、`schemaVersion=1`、`appVersion`、`exportedAt`、`books[{id,title,folderName}]` 与 `skippedCount`；不重复打包旧 `.zip`、`.tmp` 与「自动备份」目录；先写临时文件再 rename 原子落盘；返回路径、书稿数、跳过数与字节数。
- **完整数据导入（ZIP / 解压文件夹）**：`library.importAllData(sourcePath, options)` 支持 `.zip` 与数据文件夹（`locateBackupRoot` 允许解压后外层多一层目录）；ZIP 解压前逐条校验条目名，拒绝绝对路径、盘符、空段与 `..` 路径穿越，限制 100000 条目与解压 4GB，解压到 `userDataDir/restore-<pid>-<ts>` 临时目录并在结束后清理；校验 `kind` 与 `schemaVersion`；每本书复制到 `settings.defaultSaveDir || defaultBooksDir` 下唯一目录后调用 `importBookFolder` 重新登记；本机已存在且可读的同编号书稿跳过不覆盖；读取 `settings.json` 合并恢复（保留本机 `defaultSaveDir`，`lastOpenedBookId` 仅在本机存在对应书稿时恢复，重新归一化并调度自动备份）；返回来源类型、导入/跳过数量、导入书稿标题、跳过原因、设置是否恢复与目标目录。
- **IPC 与界面入口**：`electron/main.cjs` 新增 `data:exportAll`（保存框默认文件名 `文火完整数据-<时间戳>.zip`）与 `data:importAll`（按 `mode: 'zip' | 'folder'` 打开 ZIP 文件或文件夹选择框）；`src/api.ts` 新增 `DataExportResult` / `DataImportResult` 类型与 `exportAllData()` / `importAllData(mode)`；新增 `src/components/DataTransferModal.vue` 弹窗（导出卡片、ZIP 导入、文件夹导入、错误与导入/跳过结果明细）；`ShelfView.vue` 顶栏新增「数据迁移」按钮；`stores/app.ts` 新增 `refreshAll()`，导入后原地刷新书架与设置且不关闭弹窗。

### 变更

- `electron/services/library.cjs` 新增 `copyDirRecursive` 用于导入书稿复制，避免当前 Windows Node v22.23.2 环境 `fs.cpSync` 复制含 `.book.sqlite` 目录时触发 `0xC0000409` 原生崩溃；`23_开发与构建手册.md` 记录该约束。
- `ShelfView.vue`、`electron/main.cjs`、`library.cjs`、`src/stores/app.ts`、`tests/storage.test.cjs` 顶部「服务需求 / 对应功能」注释补充 REQ-062 / FEAT-049。
- 版本与打包：`package.json` / `package-lock.json` 升至 `1.3.0`；`tests/e2e.cjs`、`tests/smoke-packaged.cjs` 版本断言升至 `1.3.0`；生成 `release\win-unpacked\文火.exe` 与 `release\Wenhuo-Setup-1.3.0.exe`；新增 `.gitignore`（排除 `node_modules/`、`dist/`、`release/`、`.e2e/`、`.e2e-packaged/` 等生成物），初始化 Git 并推送至 Gitee `https://gitee.com/azs_A/wenhuo-writer`（`master` 分支，公开仓库）。
- 打包瘦身与双形态发行：`package.json` 的 `build` 新增 `compression: "maximum"`、`electronLanguages: ["zh-CN","en-US"]`、`afterPack: "scripts/after-pack.cjs"`（打包后裁剪 `sql.js/dist`，仅保留 `sql-wasm.js` 与 `sql-wasm.wasm`）；实测 `release\win-unpacked` 目录约 297.6MB、`Wenhuo-Setup-1.3.0.exe` 95,799,913B（约 95.8MB）、绿色便携包 `Wenhuo-1.3.0-Portable.7z` 78,759,032B（约 78.8MB，7z 最高压缩，压缩包顶层即 `文火-1.3.0-绿色版/`，解压后双击其中 `文火.exe` 即可）；两者均低于 Gitee 发行版单附件 100MB 上限，已上传至公开仓库的发行版 `v1.3.0`（release id `1462825`）。
- 仓库公开与 README 重做：Gitee 仓库从私有改为公开；`README.md` 首屏改为醒目下载区（安装版 `.exe` 与绿色便携版 `.7z` 两张可点击卡片 + 文字直链 + SHA-256），新增 `docs/assets/readme/` 演示界面截图（使用隔离演示数据、无真实书稿与个人路径）、功能亮点、下载安装说明、数据位置与隐私、以及按版本倒序持续维护的「更新与修复记录」；仓库根目录补充标准 MIT `LICENSE` 文件。
- 公开仓库数据边界：新增 `scripts/check-repo-clean.cjs` 与 `npm run check:repo`，同时扫描跟踪文件、未跟踪文件与完整 Git 历史，阻断书稿目录、`.sqlite/.db`、`window-state.json`、`database-backups`、安装包与压缩包入库；`.gitignore` 补充用户书稿、数据库、设置、备份与二进制忽略规则；清理 `AGENTS.md`、`docs/L2_实现/23_开发与构建手册.md` 中的本机绝对路径；核对历史无任何用户书稿/数据库/设置/备份/安装包。
- 文档同步：`10` 新增 REQ-062 并更新需求统计（P0 35、P1 23、P2 4、合计 62）；`11` 新增 FEAT-049、V1.3 分组与汇总（49/49）；`12` 新增 V1.3 章节与版本总览；`20` 新增 §4.1 完整数据包格式与导入流程、IPC 通道与模块落点；`22` 新增数据迁移弹窗规格与交互规则；`23` 更新目录结构、测试口径（7 项 / 21 阶段）、产物体积与名称、`copyDirRecursive` 约束、打包裁剪与公开仓库发布规则；`30` 新增「数据迁移」操作与 FAQ；`31` 新增完整数据迁移包备份类型、整机恢复步骤与检查清单；`KNOWN_ISSUES.md` 登记 DOC-CONFLICT-007/008 并更新 KI-002/KI-012；`AGENTS.md`、`README.md`、`PROGRESS.md`、`docs/INDEX.md` 同步 V1.3.0 公开状态与行数；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

### 验证

- `npx vite build` 成功；`node --test tests\storage.test.cjs` 7/7 通过（新增完整数据导出与导入用例：ZIP 结构、两本书稿正文/状态/标签/灵感/快照与设置恢复、本机保存位置保持、重复导入跳过、解压文件夹导入、`../` 恶意条目拒绝、普通文件夹提示）；`node tests\e2e.cjs` 21 阶段 `ALL PASSED`（新增 21：界面导出完整 ZIP，再导入同包显示「导入 0 本、跳过 1 本」与同编号跳过原因，0 页面错误）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`（版本断言 1.3.0；瘦身后最终目录版复跑通过）；`npm run check:repo` 输出 `PASS`（跟踪文件与 Git 历史均不含用户数据/二进制）；Gitee 仓库匿名访问返回 200，发行版两个附件直链匿名 HEAD 均返回 200。

### 安全

- 不新增 AI、联网、遥测或自动更新能力；完整数据读写全部在本地主进程完成，渲染层仍只经 `src/api.ts` 调固定 IPC 通道；不修改全局库/局部库 DDL，`schema_version` 保持 1；正文与快照正文仍为独立 Markdown 文件，sqlite 不含正文。
- 公开仓库只包含软件源码、文档与虚构演示素材；`.gitignore`、`npm run check:repo` 与发布前检查确保不含任何真实用户书稿、数据库、设置、备份或安装包。

## [1.2.1] — 2026-12-16

写作页正文对齐微调。不新增 REQ/FEAT 编号；细化 REQ-059 与 FEAT-046，版本路线图 V1.2 注明 1.2.1 修正。

### 变更

- **正文首行与章节头左对齐**：`src/components/EditorPane.vue` 的 `.editor-paper :deep(.ProseMirror p)` 取消 `text-indent: 2em`，改为 `text-indent: 0`；轻预览下每段首行左边缘与「第N章」及章节头分隔线对齐，消除正文相对章节头向右缩进造成的左侧空洞感。
- 测试同步：`tests/e2e.cjs` 新增步骤 4b 对齐断言（计算段落 `text-indent` 须 <1px，首行文字左边缘与 `.chapter-heading` 左边缘水平偏差 ≤2px）；`tests/e2e.cjs` 与 `tests/smoke-packaged.cjs` 版本断言升至 `1.2.1`。
- 版本与打包：`package.json` / `package-lock.json` 升至 `1.2.1`；重新生成 `release\win-unpacked\文火.exe` 与 `release\Wenhuo-Setup-1.2.1.exe` 并通过 4 步打包冒烟。
- 文档同步：`10` 的 REQ-059 增加「无 2em 首行缩进、首行与章节头左对齐（偏差 ≤2px）」验收；`11` 的 FEAT-046 记录该修正；`22` 组件规格与交互规范新增「正文对齐」规则；`12/20/23/30/31` 与 `AGENTS.md`、`PROGRESS.md`、`KNOWN_ISSUES.md`、`README.md`、`docs/INDEX.md` 同步至 V1.2.1；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

### 验证

- `npx vite build` 成功（122 modules，dist JS 557.25KB / CSS 78.29KB）；`node --test tests\storage.test.cjs` 6/6 通过；`node tests\e2e.cjs` 20 阶段 `ALL PASSED`（含 4b，0 页面错误）；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`。

### 安全

- 无数据格式、离线或 AI 能力变化；正文仍为独立 Markdown 文件，sqlite 不含正文。

## [1.2.0] — 2026-12-16

写作体验与导出增强。新增 REQ-059 → REQ-061 与 FEAT-046 → FEAT-048，版本路线图新增 V1.2。

### 新增

- **紧凑章节头与直接开写（REQ-059 / FEAT-046）**：`EditorPane.vue` 移除原先居中的大章头与独立格式工具条行，将章节头移入 `.editor-paper` 顶部为单行 `.chapter-heading`：左侧显示「第N章」`.chapter-ordinal` + 章节名输入框（placeholder「章节名（可留空）」），右侧显示当前卷标签 `.chapter-volume`（「第N卷 · 卷名」）与内联格式按钮（加粗/斜体/二级标题/正文/引用）；正文紧贴章节头下方开始。`.editor-paper` 顶部内边距由 26px 收紧为 14px（底部 96px），暖纸主题 `--editor-page-top` 由 20px 改为 12px。
- **卷名设置与自由增删卷（REQ-060 / FEAT-047）**：`SidebarTree.vue` 卷行固定显示「第N卷」+ 有卷名时并列 `.row-title`；新增常显铅笔按钮 `.row-edit`（设置卷名）并保留双击/右键「设置卷名」入口；行内输入 placeholder「卷名（可留空）」；侧栏底部新增常显虚线按钮 `.side-add-btn`「新增一卷」；章节行同步显示「第N章」+ 可选章名；编辑器章节头当前卷标签同步显示「第N卷 · 卷名」。
- **多格式导出与按卷/按章选择（REQ-061 / FEAT-048）**：`ExportModal.vue` 重写为「导出书稿」弹窗，范围三卡「整书 / 按卷 / 按章」：按卷可多选卷并全选/清空，按章按卷分组勾选章节（组头全选/半选/清空），显示章数与字数并默认勾选当前卷/当前章；格式四卡「Markdown（.md）/ 纯文本（.txt）/ EPUB（.epub）/ HTML（.html）」；动态说明导出章数与文件名后缀。
- **导出后端标准格式**：`text.cjs` 新增并导出 `escapeHtml`、安全 URL、`markdownToPlainText`、`markdownToHtml`；`library.buildExport(bookId, options)` 支持 `scope: 'book' | 'volume' | 'chapter'`、`volumeIds[]`、`chapterIds[]`、`format: 'md' | 'txt' | 'html' | 'epub'`；MD/TXT 单文件合并，HTML 输出自包含 HTML5 暖纸阅读样式，EPUB 生成标准 EPUB 3（`mimetype` 首项 STORE、`META-INF/container.xml`、`OEBPS/content.opf`、`OEBPS/nav.xhtml`、`OEBPS/style.css` 与每章独立 `chap-XXX.xhtml`）；空选择报错，文件名后缀按整书/单卷/多卷/单章/多章规则生成。

### 变更

- `electron/main.cjs` 的 `books:export` 接收 `volumeIds`/`chapterIds`，按 4 种格式配置保存对话框过滤器，标题改为「导出书稿」；`src/api.ts` 扩展 `exportBook` 参数类型；`db.cjs` 的 `atomicWriteFile` 支持 `Buffer`（EPUB 二进制）与字符串；`WriterView.vue` 导出按钮 title/aria 改为「导出书稿」；`src/utils/shortcuts.ts` 的 `open-export` 标签改为「导出书稿」。
- `adm-zip` 使用 `new AdmZip(null, { noSort: true })` 并在首位写入未压缩的 `mimetype`，修复默认 `toBuffer()` 按文件名排序导致的 EPUB 不合规问题。
- 导出弹窗样式收紧（`.export-form` gap 12px、选择卡/勾选列表紧凑高度），使 1080p 下尽量少滚动。
- 测试同步：`tests/storage.test.cjs` 扩展导出断言（第二卷「风起」、含加粗标记的三章、MD/TXT/HTML/EPUB、按卷/按章筛选、文件名、空选择报错、EPUB ZIP 结构与 `mimetype` 偏移 38/方法 0）；`tests/e2e.cjs` 升级版本断言 1.2.0 并新增 3b 紧凑章节头与间距、3c 卷名编辑、18 整书 MD、19 按章 TXT、20 整书 EPUB，共 20 阶段；`tests/smoke-packaged.cjs` 版本断言改为 1.2.0。
- 文档同步：`10/11/12` 新增 REQ-059→061、FEAT-046→048 与 V1.2 章节并扩展 REQ-042/FEAT-033；`20/22/23/30/31` 同步章节头、卷名、导出、测试与产物；`AGENTS.md`、`PROGRESS.md`、`KNOWN_ISSUES.md`、`README.md`、`docs/INDEX.md` 更新为 V1.2.0；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改（无数据库结构变更，`schema_version` 保持 1）。

### 验证

- `npx vite build` 成功（122 modules，dist JS 557.25KB / CSS 78.29KB）；`node --test tests\storage.test.cjs` 6/6 通过；`node tests\e2e.cjs` 20 阶段 `ALL PASSED`（0 页面错误）；打包产物 `release\win-unpacked\文火.exe` 与 `release\Wenhuo-Setup-1.2.0.exe` 生成；`node tests\smoke-packaged.cjs` 4 步 `ALL PASSED`。

### 已知问题与折衷

见 `KNOWN_ISSUES.md`：KI-011 收敛为未实现 Word/PDF 导出（EPUB 与 HTML 已在 V1.2.0 实现）；KI-003 的端到端阶段数更新为 20；新增 DOC-CONFLICT-006（旧导出/阶段数描述已同步），无未决冲突。

### 安全

- 离线红线未改变：无 AI、无联网、无遥测；正文与快照正文仍为独立 `.md`，sqlite 不含正文；状态不锁稿、留白标题不催促规则未变；HTML 导出对标题/正文做转义并拒绝 `javascript:` 等危险链接协议；EPUB 全部文本与属性经 XML 转义。

## [1.1.0] — 2026-12-16

品牌重塑与暖色写作主题升级。不新增 REQ/FEAT 编号；升级 REQ-046 与 FEAT-037，版本路线图新增 V1.1。

### 新增

- **品牌重塑为「文火」**：产品名「文火」（Wenhuo，slogan「慢火熬字，长夜有灯」），包名 `wenhuo-writer`，appId `com.wenhuo.writer`，窗口标题「文火」，默认书稿目录 `文档\文火书稿`，设置目录 `%APPDATA%\wenhuo-writer`，安装包 `Wenhuo-Setup-1.1.0.exe`；全局桥接对象改为 `window.wenhuo`，拖拽 MIME 改为 `text/wenhuo-tree`；源码、测试、配置与全部文档中旧品牌字符串已清除。
- **暖色写作主题「炉火」`ember`（默认）**：暖棕黑背景 `#14100c`、暖米色正文 `#e3d5c0`、余烬橙强调 `#d68b4a`；书架带静态余烬光晕，写作区顶部带暖色微光，主按钮带暖色投影；全部为静态渐变，不引入持续动画，不触碰高刷性能红线。
- **暖纸主题「暖纸」`parchment`**：暖米黄纸感背景 `#ebe0cc`、深褐正文 `#4a3728`、赤陶/赭石强调 `#b05f32`；编辑器呈现一张带柔和投影与圆角的暖色纸页（`--editor-surface` / `--editor-page-shadow` / `--editor-page-radius` / `--editor-page-top`）。旧版设置键 `paper` 在 `library.cjs` 读取时自动迁移为 `parchment`，CSS 亦保留 `[data-theme='paper']` 兼容选择器。
- **品牌标识与图标**：新增 `src/components/BrandMark.vue`（炉火 + 稿纸造型内联 SVG），用于启动屏与书架顶栏；新增 `build/icon.svg`、`build/icon.png`（512px 圆角透明）、`build/icon.ico`（16/24/32/48/64/128/256 多尺寸）与 `public/icon.svg` favicon；新增 `scripts/build-icon.cjs` 与 `npm run icon` 可复现生成；`package.json` 的 `build.win.icon` 指向 `build/icon.ico`，开发态 `BrowserWindow` 同步加载图标。
- **封面渐变扩充**：`src/utils/gradient.ts` 由 8 套扩充为 12 套（新增炉火、陶土、梅子暖、橄榄暖 4 套暖调），空标题首字占位由「笺」改为「火」。

### 变更

- 默认主题由 `ink` 改为 `ember`（`src/stores/app.ts`、`electron/services/library.cjs`、`src/App.vue`、`src/api.ts`）；主题集合为 `ember` / `parchment` / `ink` / `mist`；设置弹窗由 3 卡改为 2×2 四卡并更新说明文案；`<html data-theme>` 增加旧值 `paper` → `parchment` 的运行时兜底。
- 书架顶栏改为「BrandMark + 文火 + 慢火熬字，长夜有灯 + 书架（归档区）计数」品牌锁定组合；启动屏改为 BrandMark + 文火 + slogan；设置页与页脚统一显示「文火」；`index.html` 标题改为「文火 · 慢火熬字」并加 `theme-color #14100c` 与 favicon。
- `package.json` / `package-lock.json` 版本升至 `1.1.0`；`artifactName` 改为 `Wenhuo-Setup-${version}.${ext}`；窗口底色改为 `#14100c`。
- 测试更新：存储测试增加默认主题 `ember` 与旧 `paper` 迁移断言；端到端脚本断言默认 `data-theme="ember"`、四张主题卡片、暖纸 `parchment`、玄墨 `ink`，版本断言更新为 `1.1.0`；打包冒烟脚本启动 `release/win-unpacked/文火.exe` 并断言版本 `1.1.0`。
- 文档同步：全部 docs 元信息文档版本升至 1.1、软件版本 V1.1.0；`22_视觉与交互规范.md` 重写四主题完整令牌表；`12_版本路线图.md` 新增 V1.1 章节；`23_开发与构建手册.md` 补充图标生成命令与打包配置；`AGENTS.md`、`PROGRESS.md`、`KNOWN_ISSUES.md`、`README.md`、`docs/INDEX.md` 同步。

### 已知问题与折衷

见 `KNOWN_ISSUES.md`（KI-001 → KI-012）。KI-010 的自定义应用图标部分已在本版完成，仅余 Windows 代码签名；其余仍为非阻断项。新增登记 DOC-CONFLICT-005（旧文档主题/品牌描述已同步）。

### 安全

- 离线红线未改变：主进程继续拦截一切非本地请求，无任何 AI、联网、遥测或自动更新依赖；正文与快照正文仍为独立 `.md` 文件，sqlite 不含正文；默认书稿目录更名不影响已存在的书稿文件夹，旧书稿可直接导入打开。

## [1.0.0] — 2026-12-16

首个完整交付版本（原品牌名「墨笺」，自 1.1.0 起更名为「文火」）。覆盖 V0.1 → V1.0 全部 45 条功能（FEAT-001 → FEAT-045）与 58 条需求（REQ-001 → REQ-058）。

### 新增

- **书架与书稿管理（V0.1 / V0.2）**：启动默认进入书架；卡片视图与列表视图切换并持久化；卡片展示封面（无封面按书稿 ID 生成柔和渐变）、书名（空显示「未命名书稿」）、状态徽章、总字数、最后编辑时间与标签；鼠标悬浮低强度位移与颜色过渡；状态页签（全部/连载/搁置/完结）带计数并与搜索、标签筛选叠加；搜索书名与标签；四种排序；自定义标签编辑；「继续写」与上次打开书稿记忆；9 项右键菜单；归档区（归档不删除、可恢复）；删除整本书稿确认后进入 Windows 系统回收站；书稿卡片/列表虚拟滚动。
- **开新书与书稿隔离（V0.1）**：`开新书` 弹窗所有输入项可跳过（书名可空、封面可选、模板可选、保存路径可改）；长篇分卷模板（3 卷各 1 章）与短篇单章模板（1 卷 1 章）；独立书稿文件夹（`01_正文`、`02_设定资料`、`03_灵感碎片池`、`04_导出备份`、`.meta`）；「导入书稿」原地登记已有书稿文件夹。
- **写作页与目录树（V0.1 / V0.2）**：三栏可折叠布局；新增卷/章自动递增序号并切入新章；书名、卷名、章名可永久留空，界面只显示序号且不催促；行内重命名（可清空）；同卷拖拽排序、跨卷拖拽移动（章文件随卷搬迁并按目标卷最大章号顺延命名）、卷拖拽排序（只更新 position 不改文件夹名）；卷/章右键菜单（重命名、移动、复制、删除）；本书回收站（恢复、二次确认彻底删除并清理 Markdown 与快照文件）；书稿状态三态手动切换且任何状态不锁稿。
- **编辑器与自动保存（V0.1）**：轻预览（ProseMirror + prosemirror-markdown）与 Markdown 源码视图双内核；格式工具条（加粗/斜体/二级标题/正文/引用）；空文档占位与空章标题占位；专注全屏模式（Esc 退出）；700ms 防抖静默自动保存、串行 flush、保存状态显示与失败提示；关闭窗口时 `chapter:save-sync` 同步落盘当前章；本章/本卷/全书三档字数实时淡色显示；字数规则前后端一致。
- **版本快照（V0.3）**：手动快照与保存触发自动快照（旧正文非空且距最近快照 ≥5 分钟）；快照列表（时间、字数、类型自动/手动/回滚前/替换前）、预览、删除；回滚前自动保存「回滚前」快照；每章最多 60 份并清理最旧。
- **全书检索与替换（V0.3）**：跨卷检索（普通/正则/区分大小写），返回卷章、行号、前后 28 字上下文并高亮，最多 400 条并提示截断；预览后修改条件使预览过期并禁用替换；确认后逐章替换，替换前为受影响章保存「替换前」快照；正则支持 `$1`；提示替换处数与涉及章数并刷新当前编辑器。
- **辅助面板（V0.4）**：右侧辅助面板可收起，含「设定」「灵感」页签；设定卡片按类别（人物/势力/地点/道具/自定义）管理并支持动态键值字段，保存为 JSON；灵感碎片池新增、置顶、删除、插入当前章末尾，保存为 JSON。
- **导出与备份（V0.4）**：导出整书或单卷为 Markdown / 纯文本（空标题输出序号）；手动整书 ZIP 备份；设置中自动整书备份（间隔 15/30/60/120/240 分钟、保留份数可调），自动快照清理最旧并通过排除规则避免嵌套；外部 `.txt`/`.md`/`.markdown` 拖入写作页自动追加章节（UTF-8 严格解码失败回退 GB18030，txt 一行一段并转义行首 Markdown 标记）。
- **外观与设置（V1.0）**：三主题（玄墨默认暗色护眼 / 宣纸柔和米白 / 雾白浅灰）；字体预设与自定义字体栈、字号、字重、行高、页边距、栏宽实时生效并持久化；15 条快捷键全量自定义（录制、校验必须含 Ctrl/Alt/Meta 或 F1–F12、冲突检测、清空、单项/全部恢复默认、录制隔离）；窗口尺寸/位置/最大化与上次书稿记忆。
- **架构与数据（V0.1–V1.0）**：Electron 37 主进程 + 沙箱化 preload + `src/api.ts` IPC 契约；后端四个服务模块 `db.cjs`、`text.cjs`、`bookStore.cjs`、`library.cjs`；sql.js（WASM）实现全局库 `library.sqlite` 与局部库 `.meta/book.sqlite`，含完整 DDL、`schema_version=1`、顺序事务迁移、升级前备份、`SCHEMA_TOO_NEW` 保护；正文与快照正文均为独立 Markdown 文件且 sqlite 不含正文；原子写入（临时文件+rename）；逐书稿容错；离线请求拦截默认拒绝非本地请求；`backgroundThrottling:false`；所有源码模块顶部「服务需求/对应功能」注释。
- **文档体系**：`AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`；`docs/INDEX.md`；L0 `00_项目宪法.md`、`01_术语表.md`、`ADR-0001` → `ADR-0006`；L1 `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md`；L2 `20_技术架构.md`、`21_数据结构与文件规范.md`（含完整 DDL 与迁移流程）、`22_视觉与交互规范.md`、`23_开发与构建手册.md`；L3 `30_用户操作手册.md`、`31_快捷键与备份恢复.md`。
- **测试与打包**：`tests/storage.test.cjs` 6 项全部通过；`tests/e2e.cjs` 18 阶段 `ALL PASSED`（0 页面错误）；`tests/smoke-packaged.cjs` 针对打包产物 4 步 `ALL PASSED`；`npx vite build` 成功；`npm run build` 生成 `release/win-unpacked/墨笺.exe`；`npm run dist` 生成 NSIS 安装包 `release/Mojian-Writer-Setup-1.0.0.exe`（以上为 1.0.0 历史产物名；1.1.0 起改为 `文火.exe` 与 `Wenhuo-Setup-1.1.0.exe`）。

### 变更

- 桌面技术栈由原规格的 Tauri + Rust + WebView2 调整为 Electron + Node（原因：交付环境无 Rust 工具链，详见 ADR-0002）；原 Tauri 路线与限制如实记入 ADR 与 `KNOWN_ISSUES.md`。
- 编辑器内核采用 ProseMirror + prosemirror-markdown（见 ADR-0003）；数据库访问采用 sql.js WASM 免原生编译。
- 修正 `SnapshotModal` 类型标签以兼容 `before-rollback` / `before-replace`；统一 `MoveChapterModal`、`MoveVolumeModal` 提示文案与后端「同卷不改名、跨卷顺延命名、卷只调顺序」规则；`EditorPane` 增加格式工具条与空文档占位。
- 统一全部源码与测试文件顶部追溯注释为最终 REQ/FEAT 编号体系（REQ-001 → REQ-058、FEAT-001 → FEAT-045）。

### 已知问题与折衷

见 `KNOWN_ISSUES.md`（KI-001 → KI-012），均为非阻断项：240Hz/165Hz 物理屏实测报告待补、安装包未签名且体积约 110MB、使用默认 Electron 图标、无 v2 迁移实例、端到端仅覆盖部分 UI 手势等。

### 安全

- 离线红线：Electron 主进程拦截一切非本地请求（开发模式仅放行本机 Vite），拒绝权限请求与新窗口，禁止外部导航；无任何 AI、联网、遥测或自动更新依赖。
- 正文永不进入 sqlite；书稿文件夹自包含，任意文本编辑器可直接打开全部 `.md`。

## [未发布]

- 无。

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

## 已实现 / 未实现

| 已实现 | 未实现 |
|---|---|
| 归档文火 1.0.0 → 1.4.3 全部版本的变更、验证与安全说明，历史内容保持原样。 | 不记录 1.4.4 及以后版本（见 CHANGELOG.md）；不含未发布占位项。 |
