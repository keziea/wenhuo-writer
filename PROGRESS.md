# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-16 |
| 当前版本 | 文火 V1.3.0（`package.json`：`1.3.0`） |
| 当前阶段 | V1.3.0 完整数据导出与导入 + 公开发布：代码、测试、文档、打包瘦身、Gitee 公开仓库与发行版全部完成 |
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
| V1.3 | FEAT-049：完整数据 ZIP 导出（全部书稿 + 设置）、ZIP/解压文件夹导入、路径安全校验、同编号跳过、设置恢复；Wenhuo-Setup-1.3.0.exe | 已完成 | 构建 + 存储测试 7/7 + 端到端 21 阶段（含 21 数据迁移） + 目录版/安装包 + 打包冒烟 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md` | 已完成（V1.3.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（行数与版本已重算） |
| L0 | `00_项目宪法.md`、`01_术语表.md`、`ADR-0001` → `ADR-0006` | 已完成（本版未改动） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（REQ-062、FEAT-049、V1.3 已同步） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（数据迁移契约/组件/测试/打包已同步；21 未改动） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（数据迁移入口、ZIP/文件夹导入与恢复步骤已同步） |

## 4. 验证记录（本轮 V1.3.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功（chunk >500KB 警告为既有非阻断项） | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 7/7 通过（新增完整数据 ZIP/文件夹导入、设置恢复、冲突跳过、恶意路径拒绝） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 21 阶段 `ALL PASSED`，页面错误 0（21：数据迁移导出完整 ZIP，导入同包安全跳过已有书稿） | `.e2e\*.png`（含 `08-data-transfer.png`）、`.e2e\full-data.zip` |
| 目录版打包 | `npx electron-builder --win --x64 --dir` | 生成 `release\win-unpacked\文火.exe`（目录约 297.6MB） | `release\win-unpacked\` |
| 安装包打包 | `npx electron-builder --win --x64` | 生成 `release\Wenhuo-Setup-1.3.0.exe`（95,799,913B，约 95.8MB）与 blockmap | `release\` |
| 绿色便携包 | 在 `release/portable-stage` 内以 7z 最高压缩 `文火-1.3.0-绿色版`（复制自 `win-unpacked`，去 `debug.log`） | 生成 `release\Wenhuo-1.3.0-Portable.7z`（78,759,032B，约 78.8MB，顶层目录 `文火-1.3.0-绿色版/`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 4 步 `ALL PASSED`（使用 `release\win-unpacked\文火.exe`，版本断言 1.3.0） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（无系统 git 时 `GIT_EXE` 指向便携 MinGit） | `PASS`：跟踪文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.3.0](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.3.0) | 仓库匿名访问 200；安装版与绿色版附件上传成功，匿名直链均返回 HTTP 200 | 发行版附件 `Wenhuo-Setup-1.3.0.exe`、`Wenhuo-1.3.0-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；`Wenhuo-Setup-1.1.0.exe`、`Wenhuo-Setup-1.2.0.exe`、`Wenhuo-Setup-1.2.1.exe` 为历史产物，当前交付物为 `Wenhuo-Setup-1.3.0.exe` 与 `Wenhuo-1.3.0-Portable.7z`；超限的旧 `Wenhuo-1.3.0-Portable.zip` 已清理，不上传。

## 5. 本轮改动摘要（2026-12-16，V1.3.0）

1. 完整数据导出：`library.exportAllData` 将全部已登记且可读取书稿的完整书稿文件夹（正文、局部库、设定、灵感、快照、封面）与设置打包为单个 ZIP，含 `manifest.json`（`kind=wenhuo-full-backup`、`schemaVersion=1`）与 `settings.json`；排除旧 `.zip`、`.tmp` 与 `04_导出备份/自动备份`，原子落盘。
2. 完整数据导入：`library.importAllData` 支持 `.zip` 与解压后的数据文件夹（允许外层多一层目录）；ZIP 逐条校验路径阻止绝对路径/`..` 穿越并限制 100000 条、4GB，解压至 `userDataDir/restore-*` 临时目录并在结束后清理；书稿用 `copyDirRecursive` 复制到当前书稿目录（规避本机 Node 22 `fs.cpSync` 原生崩溃）并 `importBookFolder` 登记；本机同编号书稿跳过不覆盖；设置随包恢复但保留本机 `defaultSaveDir`，`lastOpenedBookId` 仅在有效时恢复；返回导入/跳过明细。
3. IPC 与前端：`main.cjs` 新增 `data:exportAll`/`data:importAll`（按模式打开文件/文件夹选择框）；`src/api.ts` 新增类型化封装；新增 `DataTransferModal.vue`（导出、ZIP 导入、文件夹导入与结果明细）；`ShelfView.vue` 顶栏新增「数据迁移」入口；`stores/app.ts` 新增 `refreshAll()`，导入后不重载整页、不关闭弹窗，原地刷新书架与设置。
4. 测试同步：`tests/storage.test.cjs` 新增第 7 个用例（ZIP 结构、设置与正文/灵感/快照恢复、重复导入跳过、解压文件夹导入、恶意路径拒绝、普通文件夹报错）；`tests/e2e.cjs` 升级版本断言 1.3.0 并新增步骤 21（数据迁移导出与导入跳过）；`tests/smoke-packaged.cjs` 版本断言升至 1.3.0。
5. 版本、打包与仓库：`package.json` / `package-lock.json` 升至 `1.3.0`；重新生成 `release\win-unpacked\文火.exe`、`release\Wenhuo-Setup-1.3.0.exe` 并通过 4 步打包冒烟；新增 `.gitignore`，初始化 Git 仓库并推送至 Gitee `https://gitee.com/azs_A/wenhuo-writer`（`master` 分支）。
6. 文档同步：`10` 新增 REQ-062 并更新统计；`11` 新增 FEAT-049 与状态汇总；`12` 新增 V1.3 章节；`20/22/23/30/31` 同步数据包格式、安全解压、组件规格、测试与产物、手册与恢复步骤；`CHANGELOG.md` 新增 1.3.0；`KNOWN_ISSUES.md`、`AGENTS.md`、`README.md`、`docs/INDEX.md` 同步版本、编号与行数；`docs/L0_宪法/**` 与 `21_数据结构与文件规范.md` 未修改。
7. 打包瘦身与公开发布：`package.json` 的 `build` 新增 `compression: "maximum"`、`electronLanguages: ["zh-CN","en-US"]`、`afterPack: "scripts/after-pack.cjs"`（打包后裁剪 `sql.js/dist` 仅保留 `sql-wasm.js` 与 `sql-wasm.wasm`）；目录版约 297.6MB、安装包 95.8MB、绿色 `.7z` 78.8MB（满足 Gitee 单附件 ≤100MB）；仓库由私有改为公开；创建 Gitee 发行版 `v1.3.0`（id `1462825`）并上传安装包与绿色包附件；重做 `README.md` 首屏下载区、产品界面截图与持续更新的「更新与修复记录」，配图位于 `docs/assets/readme/`（使用隔离演示数据、无真实书稿与本机路径）；新增 `scripts/check-repo-clean.cjs` 与 `npm run check:repo`，`.gitignore` 补充用户书稿/数据库/设置/备份/安装包忽略规则；清理本机绝对路径；仓库历史审计通过，仅含软件源码、文档与虚构演示素材。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| 打包瘦身与双形态下载（安装版 / 绿色便携版） | 已完成（95.8MB `.exe` + 78.8MB `.7z`，作为 Gitee 发行版 `v1.3.0` 附件） |
| README 重做与公开仓库清洁审计 | 已完成（顶部下载区 + 界面展示 + 更新/修复记录；`npm run check:repo` 通过） |

## 7. 下一步

| 优先级 | 事项 | 关联 |
|---|---|---|
| 低（验证补证） | 在 165Hz / 240Hz 物理显示器上按 REQ-050 口径人工实测并记录帧时间 | KI-001 |
| 低（体验） | 写作页支持 `new-book` 快捷键；打开书稿记忆上次章节；Vite 分包消除体积警告；EPUB 封面嵌入；按需增加散文件夹导出与选择性导入 | KI-004 → KI-006 |
| 低（工程化） | 补充目录树拖拽/重命名等 UI 手势自动化用例；打包版完整端到端回归 | KI-003、KI-009 |
| 低（发行） | 配置 Windows 代码签名证书（应用图标已在 V1.1.0 完成）；每次更新与修复同步写入 README「更新与修复记录」并上传新版发行版附件 | KI-010 |
| 中（后续版本） | 如需继续迭代 V1.4：先登记 REQ-063+/FEAT-050+ 与路线图章节，再按发布门禁推进 | 12_版本路线图 |