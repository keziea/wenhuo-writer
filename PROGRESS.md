# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-16 |
| 当前版本 | 文火 V1.3.2（`package.json`：`1.3.2`） |
| 当前阶段 | V1.3.2 左侧目录树卷 / 章层级缩进优化：代码、测试、文档、双形态打包与 Gitee 发行版同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-062 | 62 | 62 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-062 为 V1.3.0 新增完整数据导出与导入；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-049 | 49 | 49 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条；FEAT-049 为 V1.3.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-050 起、新增需求从 REQ-063 起登记 |

## 2. 版本进度

| 版本 | 功能范围 | 状态 | 验证 |
|---|---|---|---|
| V0.1 | FEAT-001 → FEAT-018（书架、开新书、目录树、编辑器、自动保存、字数） | 已完成 | 端到端冒烟覆盖 |
| V0.2 | FEAT-019 → FEAT-025（状态不锁稿、筛选计数、右键、归档区、删除入系统回收站、本书回收站、窗口记忆） | 已完成 | 端到端冒烟覆盖 |
| V0.3 | FEAT-026 → FEAT-029（快照、预览回滚删除、全书检索、正则替换与替换前快照） | 已完成 | 端到端冒烟覆盖 |
| V0.4 | FEAT-030 → FEAT-036（辅助面板、设定卡片、灵感池、导出、自动备份、手动 ZIP、拖入导入） | 已完成 | 端到端冒烟覆盖（自动备份调度未做真实等待测试） |
| V1.0 | FEAT-037 → FEAT-045（主题、排版、快捷键、性能、离线、原子写/迁移、测试/文档/打包） | 已完成，已并入 V1.3.0 | 构建 + 测试 + 打包 |
| V1.1 | 品牌重塑为「文火」；四主题（默认炉火 + 暖纸 + 玄墨 + 雾白）；BrandMark 与 build/icon.ico | 已完成，已并入 V1.3.0 | 构建 + 存储测试 + 端到端 + 打包 + 打包冒烟 |
| V1.2 | FEAT-046→048：紧凑章节头与直接开写、卷名设置与自由增删卷、MD/TXT/EPUB/HTML 四格式与整书/按卷/按章导出；V1.2.1 取消正文首行缩进并与章节头左对齐 | 已完成，已并入 V1.3.0 | 构建 + 存储测试 + 端到端 + 打包 + 打包冒烟 |
| V1.3 | FEAT-049：完整数据 ZIP 导出（全部书稿 + 设置）、ZIP/解压文件夹导入、路径安全校验、同编号跳过、设置恢复；Wenhuo-Setup-1.3.0.exe | 已完成，已并入 V1.3.1 | 构建 + 存储测试 7/7 + 端到端 21 阶段（含 21 数据迁移） + 目录版/安装包 + 打包冒烟 |
| V1.3.1 | 安装向导自选任意安装位置后自动在其中创建 `wenhuo-writer` 子文件夹并安装到该目录（`build/installer.nsh`）；Wenhuo-Setup-1.3.1.exe 与 Wenhuo-1.3.1-Portable.7z | 已完成，已并入 V1.3.2 | 构建 + 存储测试 7/7 + 端到端 21 阶段 + NSIS 路径规范化 8 组测试 + 打包冒烟 + Gitee 发行版附件验证 |
| V1.3.2 | 左侧目录树卷 / 章层级优化：章行相对卷行向右缩进 13px，左侧层级导轨随缩进调整，新增端到端缩进断言；Wenhuo-Setup-1.3.2.exe 与 Wenhuo-1.3.2-Portable.7z | 已完成 | 构建 + 存储测试 7/7 + 端到端 21 阶段（含 3b2 目录缩进断言）+ 打包冒烟 + 仓库审计 + Gitee 发行版附件验证 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md` | 已完成（V1.3.2 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（行数与版本已重算） |
| L0 | `00_项目宪法.md`、`01_术语表.md`、`ADR-0001` → `ADR-0006` | 已完成（本版未改动） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（版本号同步至 V1.3.2） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（22 同步目录树缩进规范，21 未改动） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（版本号同步至 V1.3.2） |

## 4. 验证记录（本轮 V1.3.2 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build`（经 `npm run dist`） | 成功（chunk >500KB 警告为既有非阻断项） | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 7/7 通过（`appVersion` 夹具同步 1.3.2） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 21 阶段 `ALL PASSED`，页面错误 0（版本断言 1.3.2）；新增 3b2 断言：章行相对卷行缩进 13px、导轨间距 18px | `.e2e\*.png`、`.e2e\full-data.zip` |
| 安装包打包 | `npm run dist`（`electron-builder --win --x64`，`nsis.include=build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.3.2.exe`（95,799,919B，约 95.8MB，SHA-256 `76ca6ab7f87fca2079e333a434dd0aaf038929019e309f8f6cc8107a36df3f76`）与 blockmap | `release\` |
| 绿色便携包 | 在 `release/portable-stage` 内以 7z 最高压缩 `文火-1.3.2-绿色版`（复制自 `win-unpacked`，去 `debug.log`） | 生成 `release\Wenhuo-1.3.2-Portable.7z`（78,759,011B，约 78.8MB，顶层目录 `文火-1.3.2-绿色版/`，SHA-256 `cf8dc9f47b1daa592238fb9eb4e04a76fc1923d28abaf05eb048838803bc3b49`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 4 步 `ALL PASSED`（使用 `release\win-unpacked\文火.exe`，版本断言 1.3.2） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.3.2](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.3.2) | 安装版与绿色版附件上传成功，匿名直链返回 HTTP 200；仓库匿名访问 200 | 发行版附件 `Wenhuo-Setup-1.3.2.exe`、`Wenhuo-1.3.2-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；`Wenhuo-Setup-1.1.0.exe`、`1.2.0.exe`、`1.2.1.exe`、`1.3.0.exe`、`1.3.1.exe` 与历史绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.3.2.exe` 与 `Wenhuo-1.3.2-Portable.7z`。

## 5. 本轮改动摘要（2026-12-16，V1.3.2）

1. 目录层级调整：`src/components/SidebarTree.vue` 的 `.chapter-row` `padding-left` 由 `28px` 改为 `42px`（章行相对卷行缩进 13px）；`.chapter-rail` `left` 由 `16px` 改为 `24px`（选中态 `23.5px`），缩进后章名与导轨保持 18px 间距；侧栏 266px 宽度与 36px 虚拟滚动行高不变。
2. 回归保护：`tests/e2e.cjs` 新增 `3b2` 断言，校验章行相对卷行缩进 8–20px、章行文字与层级导轨间距不小于 8px。
3. 测试与版本：`package.json` / `package-lock.json` 升至 `1.3.2`；`tests/e2e.cjs`、`tests/smoke-packaged.cjs` 版本断言与 `tests/storage.test.cjs` 的 `appVersion` 夹具升至 `1.3.2`。
4. 双形态产物：`npm run dist` 生成 `release\Wenhuo-Setup-1.3.2.exe`（95,799,919B）与目录版 `release\win-unpacked\文火.exe`；绿色便携包 `release\Wenhuo-1.3.2-Portable.7z`（78,759,011B，顶层目录 `文火-1.3.2-绿色版/`），均通过大小与 SHA-256 校验。
5. README 与文档：重渲染 `docs/assets/readme/download-setup.png` / `download-portable.png`（V1.3.2）；更新 `README.md` 首屏下载卡片、文字直链、发行版链接、文件名、SHA-256、安装说明与「更新与修复记录」V1.3.2 条目；更新 `CHANGELOG.md`、`AGENTS.md`、`KNOWN_ISSUES.md`、`docs/INDEX.md`；`docs/L2_实现/22_视觉与交互规范.md` 补充目录树缩进规范，`23_开发与构建手册.md` 同步版本与产物口径；规格/使用文档头部版本号同步为 V1.3.2；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。
6. Gitee 发布：提交并推送 `master`；创建新 tag 与发行版 `v1.3.2`，上传 `Wenhuo-Setup-1.3.2.exe` 与 `Wenhuo-1.3.2-Portable.7z` 并验证匿名直链 HTTP 200；`npm run check:repo` 通过，仓库仅含软件源码、文档与虚构演示素材。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| 打包瘦身与双形态下载（安装版 / 绿色便携版） | 已完成（95.8MB `.exe` + 78.8MB `.7z`，作为 Gitee 发行版 `v1.3.2` 附件） |
| README 重做与公开仓库清洁审计 | 已完成（顶部下载区 + 界面展示 + 更新/修复记录；`npm run check:repo` 通过） |
| 安装向导自选目录自动创建 `wenhuo-writer` 子文件夹 | 已完成（`build/installer.nsh`，8 组路径规范化测试通过，V1.3.1 已发布） |
| 左侧目录树卷 / 章层级缩进优化 | 已完成（章行相对卷行缩进 13px + 层级导轨，端到端 3b2 断言通过，V1.3.2 已打包并上传 Gitee） |

## 7. 下一步

| 优先级 | 事项 | 关联 |
|---|---|---|
| 低（验证补证） | 在 165Hz / 240Hz 物理显示器上按 REQ-050 口径人工实测并记录帧时间 | KI-001 |
| 低（体验） | 写作页支持 `new-book` 快捷键；打开书稿记忆上次章节；Vite 分包消除体积警告；EPUB 封面嵌入；按需增加散文件夹导出与选择性导入 | KI-004 → KI-006 |
| 低（工程化） | 补充目录树拖拽/重命名等 UI 手势自动化用例；打包版完整端到端回归 | KI-003、KI-009 |
| 低（发行） | 配置 Windows 代码签名证书（应用图标已在 V1.1.0 完成）；每次更新与修复同步写入 README「更新与修复记录」并上传新版发行版附件 | KI-010 |
| 中（后续版本） | 如需继续迭代 V1.4：先登记 REQ-063+/FEAT-050+ 与路线图章节，再按发布门禁推进 | 12_版本路线图 |