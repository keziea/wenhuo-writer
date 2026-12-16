# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-16 |
| 当前版本 | 文火 V1.4.0（`package.json`：`1.4.0`） |
| 当前阶段 | V1.4.0 全面细节扫描与体验打磨（REQ-063 / FEAT-050）：代码、测试、文档、双形态打包与 Gitee 发行版同步完成 |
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

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md` | 已完成（V1.4.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（行数与版本已重算） |
| L0 | `00_项目宪法.md`、`01_术语表.md`、`ADR-0001` → `ADR-0006` | 已完成（本版未改动） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（新增 REQ-063 / FEAT-050 并同步至 V1.4.0） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（22 同步提示条/弹窗/导出宽度，23 同步版本与产物，21 未改动） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（同步全局 Ctrl+N、上次章节、默认目录恢复与版本号） |

## 4. 验证记录（本轮 V1.4.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npm run build:renderer`（`vite build`） | 成功（chunk >500KB 警告为既有非阻断项 KI-004） | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 7/7 通过（`appVersion` 夹具同步 1.4.0） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 21 阶段 `ALL PASSED`，页面错误 0（版本断言 1.4.0）；新增 3b3 写作页 Ctrl+N 开新书并 Esc 取消、8 双层弹窗 Esc 只关最上层、17 重启回到上次章节「拖入测试」 | `.e2e\*.png`、`.e2e\full-data.zip` |
| 安装包打包 | `npm run dist`（镜像变量 + `nsis.include=build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.4.0.exe`（95,799,196B，约 95.8MB，SHA-256 `5cb72afcf0a0a2268dc8a1560ede50aea1e28c2dce2ec4e77a08909f825b893e`） | `release\` |
| 绿色便携包 | `release\portable-stage\Wenhuo-1.4.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），在该目录内以 7z 最高压缩 | 生成 `release\Wenhuo-1.4.0-Portable.7z`（78,757,640B，约 78.8MB，顶层目录 `Wenhuo-1.4.0-Portable/`，SHA-256 `8b838a2b95b95bd68a3766e1812ab4bc46ae202008d192c042d821db613f9716`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 4 步 `ALL PASSED`（使用 `release\win-unpacked\文火.exe`，版本断言 1.4.0） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.4.0](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.4.0) | 安装版与绿色版附件上传成功，匿名直链 HTTP 200；仓库 `private=false` | 发行版附件 `Wenhuo-Setup-1.4.0.exe`、`Wenhuo-1.4.0-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；历史 `1.1.0`–`1.3.2` 安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.4.0.exe` 与 `Wenhuo-1.4.0-Portable.7z`；`release\win-unpacked` 目录版 312,171,158B（约 297.7MB）。

## 5. 本轮改动摘要（2026-12-16，V1.4.0）

1. 全局开新书：`WriterView.vue` 接管 `new-book` 并挂载 `NewBookModal`；`shortcuts.ts` 将开新书归入「全局」组，`normalizeShortcutEvent` 忽略输入法组合态。
2. 上次章节记忆：`stores/app.ts` 以 `localStorage` 键 `wenhuo:last-chapter:<bookId>` 记录成功载入的章节，`openBookById` 优先恢复；不改 `21_数据结构与文件规范.md` 与 `schema_version`。
3. 细节修复：`ShelfView.vue` 修正 `@saved="onMetaSaved"` 并删除死函数；`SettingsModal.vue` 移除空监听、新增「恢复默认」默认目录按钮、录制时忽略输入法组合态；`EditorPane.vue` 引用块支持二次点击取消；`AuxPanel.vue`/`SidebarTree.vue`/`ReplaceModal.vue`/`BookMetaModal.vue`/`NewBookModal.vue` 回车改输入法安全；`BookCard.vue`/`BookRow.vue` 使用 `.self` 键盘打开；`ContextMenu.vue` 去延时挂载防止监听泄漏；`MoveChapterModal.vue`/`MoveVolumeModal.vue` 默认当前位置且未改变时禁用确认。
4. 弹窗与提示：`Modal.vue` + `utils/modalStack.ts` 实现层级栈、栈顶 Esc、自动聚焦与 Tab 焦点循环、关闭归还焦点；`stores/toast.ts` + `ToastStack.vue` 改为单条底部居中并支持点击关闭；`ExportModal.vue` 使用 `wide`；`SnapshotModal.vue` 空态与禁用原因文案、条目改为合法可键盘操作的 `div[role=button]`。
5. 测试与版本：`package.json` / `package-lock.json` 升至 `1.4.0`；`tests/e2e.cjs`、`tests/smoke-packaged.cjs`、`tests/storage.test.cjs` 版本断言/夹具同步；`e2e` 增加 3b3、双层弹窗 Esc 与 17 上次章节断言。
6. 双形态产物、README、全套文档与 Gitee 发行版 `v1.4.0` 同步；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| 打包瘦身与双形态下载（安装版 / 绿色便携版） | 已完成（V1.4.0 产物 95.8MB `.exe` + 78.8MB `.7z`） |
| README 重做与公开仓库清洁审计 | 已完成（顶部下载区 + 界面展示 + 更新/修复记录；`npm run check:repo` 通过） |
| 安装向导自选目录自动创建 `wenhuo-writer` 子文件夹 | 已完成（V1.3.1） |
| 左侧目录树卷 / 章层级缩进优化 | 已完成（V1.3.2） |
| 全面细节扫描与优化升级（V1.4.0） | 已完成（全局开新书、上次章节、输入法保护、弹窗栈、单条提示、引用切换、移动/快照/书稿信息修复、导出弹窗加宽；已打包并上传 Gitee） |

## 7. 下一步

| 优先级 | 事项 | 关联 |
|---|---|---|
| 低（验证补证） | 在 165Hz / 240Hz 物理显示器上按 REQ-050 口径人工实测并记录帧时间 | KI-001 |
| 低（体验） | Vite 分包消除体积警告；EPUB 封面嵌入；按需增加散文件夹导出与选择性导入 | KI-004、KI-011 |
| 低（工程化） | 补充目录树拖拽/重命名等 UI 手势自动化用例；打包版完整端到端回归 | KI-003、KI-009 |
| 低（发行） | 配置 Windows 代码签名证书；每次更新与修复同步写入 README「更新与修复记录」并上传新版发行版附件 | KI-010 |
| 中（后续版本） | 如需继续迭代 V1.5：先登记 REQ-064+/FEAT-051+ 与路线图章节，再按发布门禁推进 | 12_版本路线图 |