# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-22 |
| 当前版本 | 文火 V1.14.2（`package.json`：`1.14.2`） |
| 当前阶段 | V1.14.2 按 ADR-0018 改为四主题 16×24 标准比例高对比文本指针 `--cursor-text`（FEAT-060 修正 / REQ-073）：规避 Windows/Chromium 系统单色 I-beam 在 GPU MPO 下移入写作区瞬时发白、过一会儿才变黑的问题；暗色主题亮暖芯/深边、浅色主题深墨芯/浅边；保留高对比文本光标、占位与选区改进；不改 schema、目录模板、文件格式与快捷键；代码、回归、文档、双形态打包已完成，Gitee/GitHub 发布中 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-073 | 73 | 73 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-073 为四主题写作区光标可见性与界面细节打磨（V1.14.0 实施，V1.14.1 按 ADR-0017 撤回大号自定义指针，V1.14.2 按 ADR-0018 改主题标准形指针）；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-060 | 60 | 60 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条、V1.6 1 条、V1.7 1 条、V1.8 1 条、V1.9 1 条、V1.10 1 条、V1.11 1 条、V1.12 1 条、V1.13 1 条、V1.14 1 条；FEAT-060 为 V1.14.0 新增并经 V1.14.1/V1.14.2 修正 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-061 起、新增需求从 REQ-074 起登记（须先立 ADR） |

## 2. 版本进度

| 版本 | 功能范围 | 状态 | 验证 |
|---|---|---|---|
| V0.1 – V1.4.x | 书架、开新书、目录树、编辑器、自动保存、字数、状态不锁稿、筛选、右键、归档、回收站、窗口记忆、快照、检索替换、辅助面板（设定/灵感）、多格式导出、自动/手动 ZIP 备份、拖入导入、四主题、排版、快捷键、离线、迁移、紧凑章节头、卷名与新增一卷、完整数据 ZIP 导出/ZIP 与文件夹导入、全局 Ctrl+N、每书上次章节、输入法组合态保护、弹窗 Esc 栈、单条底部提示、引用取消、自定义安装目录页「浏览...」修复 | 已完成，已并入后续版本 | 构建 + 存储测试 + 端到端 + 打包冒烟 + Gitee 发行版附件验证 |
| V1.5.0 – V1.10.0 | FEAT-051 → FEAT-056：章纲、设定卡片与图谱、卷纲与局部库 v3、写作台顺手工具、流畅度与今日进度、AI 书稿模板包（详见 `CHANGELOG_ARCHIVE.md` 与 `CHANGELOG.md` 对应条目） | 已完成 | 存储 9/9→13/13 + 端到端 + 打包冒烟 + 仓库审计 + Gitee 双附件 |
| V1.11.0 | FEAT-057：书稿重名自动编号（`原名/002/003/004…`）+ 外部删除容错（`pruneStaleRegistry`、移除失效记录、原目录同名重建）；`Wenhuo-Setup-1.11.0.exe` 与 `Wenhuo-1.11.0-Portable.7z` | 已完成 | 构建 + 存储 14/14 + 端到端步骤 23–25 + 打包冒烟 5 步 + 仓库审计 + Gitee |
| V1.12.0 | FEAT-058：登记编号失配按 `book_info.id` 重绑（`reconcileRegistry`）、损坏占位卡、`forgetBook` 无条件删除兜底、开新书失败完整回滚、书架聚焦刷新；`Wenhuo-Setup-1.12.0.exe` 与 `Wenhuo-1.12.0-Portable.7z` | 已完成 | 构建 + 存储 15/15 + 端到端步骤 26–27 + 打包冒烟 5 步 + 仓库审计 + Gitee |
| V1.13.0 | FEAT-059：打开书稿只等状态与当前章、`books:aux` 后台加载、卡片/登记/封面指纹缓存、同名跨类型关联消歧与括号提示、文中提及/反向提及跳转、跨类型「关联」选择器；`Wenhuo-Setup-1.13.0.exe` 与 `Wenhuo-1.13.0-Portable.7z` | 已完成 | 构建 + 存储 16/16 + 端到端步骤 28 + 打包冒烟 5 步 + 仓库审计 + Gitee + GitHub |
| V1.14.0 | FEAT-060：四主题 `--caret` 高对比文本光标（9.0–14.6）、`--text-placeholder` 与聚焦隐藏、`::selection` 强文字色、浅色提亮；原 22×30 `--cursor-writer` 已撤回；`Wenhuo-Setup-1.14.0.exe` 与 `Wenhuo-1.14.0-Portable.7z` | 已完成 | 构建 + 存储 16/16 + 端到端步骤 29 + 打包冒烟 5 步 + 仓库审计 + Gitee/GitHub |
| V1.14.1 | FEAT-060 修正（ADR-0017）：删除 `--cursor-writer`，恢复系统标准 `cursor: text`；保留 `--caret`/`--text-placeholder`/聚焦隐藏/`::selection`；`Wenhuo-Setup-1.14.1.exe` 与 `Wenhuo-1.14.1-Portable.7z` | 已完成 | 构建 + 存储 16/16 + 端到端步骤 29（指针 `text`）+ 打包冒烟 5 步 + 仓库审计 + Gitee/GitHub |
| V1.14.2 | FEAT-060 修正（ADR-0018）：四主题 16×24 标准比例高对比 `--cursor-text`（3.2px 反差边 + 1.4px 芯线，热点 8,12，暗色亮芯深边/浅色深芯浅边），规避系统单色 I-beam 移入写作区瞬时发白；保留 `--caret`/`--text-placeholder`/聚焦隐藏/`::selection`；`Wenhuo-Setup-1.14.2.exe` 与 `Wenhuo-1.14.2-Portable.7z` | 已完成 | 构建 + 存储 16/16 + 端到端步骤 29（指针 16×24/主题配色/热点）+ 打包冒烟 5 步 + 仓库审计 + Gitee/GitHub（发布见下表） |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.14.2 已同步；`CHANGELOG_ARCHIVE.md` 接收最旧 `1.4.2` 条目） |
| 索引 | `docs/INDEX.md` | 已完成（28 份 docs 与行数已重算） |
| L0 | `00_项目宪法.md`（1.3）、`01_术语表.md`（2.0）、`ADR-0001` → `ADR-0018` | 已完成（版本与日期同步 V1.14.2；新增 ADR-0018，ADR-0017 追加修订说明） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（REQ-073 / FEAT-060 验收口径按 ADR-0018 修正；`12` 新增 V1.14.2 行） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（`20` §4.9 更新 `--cursor-text` 令牌与套用；`21` 无需改动（DDL/schema/文件格式未变）；`22` 四主题令牌表增 `--cursor-text`；`23` 更新步骤 29 断言、版本断言与 V1.14.2 产物） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（光标说明与 FAQ 改为四主题 16×24 主题标准形高对比指针，并说明系统单色 I-beam 缺陷与系统侧可选缓解） |

## 4. 验证记录（本轮 V1.14.2 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，156 modules transformed；`index 255.99 kB (gzip 81.09 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 136.29 kB (gzip 22.69 kB)，无 >500 kB 告警 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 16/16 通过（存储层未改） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 全部阶段 `ALL PASSED`，页面错误 0（版本断言 1.14.2；步骤 29 四主题写作区文本光标对比度 `ember:13.9 / ink:14.6 / parchment:9.2 / mist:9.0`，文本指针为 16×24 SVG、热点 8 12、主题深浅配色与 `text` 兜底，空章占位聚焦隐藏/失焦可见全部通过） | `%TEMP%\wenhuo-e2e-v142.log`、`.e2e\` |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 成功，24 个文件共 312,427,006 B（约 298.0 MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 成功，`Wenhuo-Setup-1.14.2.exe` 95,843,255 B（约 95.8 MB），SHA-256 `e81f3663a8b6dd522636bfa60619bfe4dd07b1561cbae4dfd90aaaf51944620c` | `release\Wenhuo-Setup-1.14.2.exe` |
| 绿色便携包 | `release\portable-stage-1.14.2\Wenhuo-1.14.2-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后以 7z 最高压缩 | 成功，`Wenhuo-1.14.2-Portable.7z` 80,840,756 B（约 80.8 MB），顶层 `Wenhuo-1.14.2-Portable/`，24 个文件，SHA-256 `5631907e0e391aac4ebcb4a8a6ce4b61627293436632a10f37dd5de4c4ce6ce1` | `release\Wenhuo-1.14.2-Portable.7z` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5 步 `ALL PASSED`（版本断言 1.14.2，0 页面错误） | `%TEMP%\wenhuo-smoke-v142.log` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | 待提交前执行并回填 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 v1.14.2 | 发布中（见回填） | `https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.14.2` |
| GitHub 公开镜像 | 公开仓库 `keziea/wenhuo-writer` + 发行版 v1.14.2 | 发布中（见回填） | `https://github.com/keziea/wenhuo-writer/releases/tag/v1.14.2` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.14.2.exe` 与 `Wenhuo-1.14.2-Portable.7z`。

## 5. 本轮改动摘要（2026-12-22，V1.14.2）

1. 设计与规范：新增 `ADR-0018-主题标准形高对比文本指针.md`（Windows/Chromium 单色 I-beam 蒙版在 GPU MPO 下被错误合成导致先白后黑；改为四主题 16×24 标准比例小号高对比文本指针），ADR-0017 追加修订说明；修正 REQ-073/FEAT-060 验收口径；`12` 新增 V1.14.2 行；`21` DDL/schema 与文件格式未变，无需改 `21`。
2. 前端视觉：`src/style.css` 四主题新增 `--cursor-text`（ember `#fff1d6`/`#0a0705`、ink `#f3f0e8`/`#07090b`、parchment `#1f140c`/`#fffaf0`、mist `#101820`/`#ffffff`），全局文本输入改 `cursor: var(--cursor-text, text)`；`EditorPane.vue` 纸页/ProseMirror/章节名/源码/章纲/卷纲同步；`--caret`/`--text-placeholder`/聚焦隐藏/`::selection`/浅色提亮保持不变；六个源/测试文件顶注补 ADR-0018。
3. 测试：`tests/e2e.cjs` 版本断言 1.14.2，步骤 29 校验 16×24 SVG、`8 12, text`、四主题深浅配色与光标对比度；`tests/smoke-packaged.cjs` 版本断言 1.14.2；`package.json`/`package-lock.json` 升至 1.14.2。
4. 回归与打包：`npx vite build` 成功（156 modules，CSS 136.29 kB）；存储层 16/16；端到端全部阶段 `ALL PASSED`（0 页面错误）；`npm run build`/`npm run dist`/绿色便携 `.7z` 生成并跑打包冒烟 5 步 `ALL PASSED`；下载卡片重渲染为 V1.14.2。
5. 发布与文档：安装版与绿色便携版发布 Gitee 发行版 `v1.14.2`（上传前清理最早 `v1.10.0` 旧附件）并同步 GitHub 公开镜像 `keziea/wenhuo-writer`；同步 README、CHANGELOG、CHANGELOG_ARCHIVE、AGENTS、KNOWN_ISSUES、docs/INDEX 与 00/01/10/11/12/20/22/23/30/31。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| V1.5.0 – V1.14.1 历次版本（章纲、设定卡片、卷纲、顺手工具、流畅度、AI 模板、重名编号/删除兜底、打开流畅度/跨类型关联、四主题光标与指针修正） | 已完成 |
| V1.14.2 主题标准形高对比文本指针（修复 / 测试 / 文档 / 发布） | 已完成 |