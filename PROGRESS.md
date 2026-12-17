# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-17 |
| 当前版本 | 文火 V1.10.0（`package.json`：`1.10.0`） |
| 当前阶段 | V1.10.0 AI 书稿模板包（FEAT-056 / REQ-069 / ADR-0012）：书架新增「AI 书稿模板」三步式弹窗；导出 `文火AI书稿模板/` 9 文件模板 ZIP 与一键复制提示词；导入支持 ZIP、文件夹（自动定位清单）与粘贴单文件文本包（`===WENHUO-FILE: 路径===`/`===WENHUO-END===`）；正文/卷纲/章纲/设定类型/卡片/灵感写入新书稿与局部库 v3，失败完整回滚；CONST-002 修订为「完全离线、零内置 AI」；代码、回归、文档、双形态打包与 Gitee 发行版同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-069 | 69 | 69 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-069 为 V1.10.0 AI 书稿模板包；REQ-054 与宪法 CONST-002 按 ADR-0012 修订表述；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-056 | 56 | 56 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条、V1.6 1 条、V1.7 1 条、V1.8 1 条、V1.9 1 条、V1.10 1 条；FEAT-056 为 V1.10.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-057 起、新增需求从 REQ-070 起登记（须先立 ADR） |

## 2. 版本进度

| 版本 | 功能范围 | 状态 | 验证 |
|---|---|---|---|
| V0.1 – V1.4.x | 书架、开新书、目录树、编辑器、自动保存、字数、状态不锁稿、筛选、右键、归档、回收站、窗口记忆、快照、检索替换、辅助面板（设定/灵感）、多格式导出、自动/手动 ZIP 备份、拖入导入、四主题、排版、快捷键、离线、迁移、紧凑章节头、卷名与新增一卷、完整数据 ZIP 导出/ZIP 与文件夹导入、全局 Ctrl+N、每书上次章节、输入法组合态保护、弹窗 Esc 栈、单条底部提示、引用取消、自定义安装目录页「浏览...」修复 | 已完成，已并入后续版本 | 构建 + 存储测试 + 端到端 + 打包冒烟 + Gitee 发行版附件验证 |
| V1.5.0 | FEAT-051：章纲（`05_章纲/` 独立 Markdown、局部库 v2 `chapter_outlines`、三视图与提示词胶囊、侧栏标记、大纲合并导出 MD/TXT/HTML/EPUB、迁移携带） | 已完成 | 存储 9/9 + 端到端 + 打包冒烟 4 步 + 仓库审计 + Gitee |
| V1.6.0 | FEAT-052：设定类型 `_types.json`、大弹窗逐项/固定模板批量建卡、16 境界模板、字段同名自动关联、地点上级多级包含、详情跳转、紧凑与放大关系图谱、备份与迁移携带 | 已完成 | 存储 10/10 + 端到端 + 打包冒烟 4 步 + 仓库审计 + Gitee |
| V1.7.0 | FEAT-053：卷纲独立 `05_章纲/第NN卷/_卷纲.md`、局部库 v3 `volume_outlines` 与 v1/v2 自动备份迁移、四视图与侧栏入口、卷名编辑、复制/回收站/迁移联动、卷纲/章纲合并导出 | 已完成 | 存储 12/12 + 端到端 + 打包冒烟 4 步 + 仓库审计 + Gitee |
| V1.8.0 | FEAT-054：Ctrl+K 命令面板、Aa 排版速调浮层、F1 快捷键与小贴士、章纲/卷纲模板复制粘贴、空状态新建第一章、剪贴板纯文本 IPC、默认快捷键 17 条 | 已完成 | 存储 12/12 + 端到端 + 打包冒烟 5 步 + 仓库审计 + Gitee |
| V1.9.0 | FEAT-055：输入减负与差量字数、ProseMirror 80ms 节流与全路径冲刷、`pendingWordCount` 复用、Vite `manualChunks` 分包、今日写作进度与 `dailyGoal`、章纲视图两处修复 | 已完成 | 存储 12/12 + 端到端含 17g + 打包冒烟 5 步 + 仓库审计 + Gitee |
| V1.10.0 | FEAT-056：AI 书稿模板包（9 文件模板 ZIP 导出、提示词复制、ZIP/文件夹/单文件文本包导入、正文/卷纲/章纲/类型/卡片/灵感落盘、失败完整回滚、三步式宽弹窗）；CONST-002 修订为完全离线零内置 AI；`Wenhuo-Setup-1.10.0.exe` 与 `Wenhuo-1.10.0-Portable.7z` | 已完成 | 构建 + 存储 13/13 + 端到端全部阶段含步骤 22 + 打包冒烟 5 步 + 仓库审计 + Gitee 双附件 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.10.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（23 份 docs 与行数已重算） |
| L0 | `00_项目宪法.md`（1.2）、`01_术语表.md`（1.7）、`ADR-0001` → `ADR-0012` | 已完成（CONST-002 修订为「完全离线、零内置 AI」；新增 TERM-44/45 与 ADR-0012） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（版本号同步 V1.10.0，新增 REQ-069 / FEAT-056，清理旧重复状态行） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（版本、产物与测试口径同步 V1.10.0；20 增 §4.7 AI 模板链路与分包数据；21 注明不改 schema 与模板工程纯文本约定；22 增 AI 书稿模板弹窗规格；23 更新组件数 32、测试口径、V1.10.0 产物与 SHA） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（版本号、AI 书稿模板包操作步骤与常见问题、导入非备份体系说明同步 V1.10.0） |

## 4. 验证记录（本轮 V1.10.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，156 modules transformed；分包输出 `index 246.84 kB (gzip 78.28 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`、CSS 130.19 kB，无 >500 kB 告警 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 13/13 通过（新增 AI 模板 ZIP 9 文件、原样导入、文本包正文/卷纲/章纲/类型/卡片/灵感落盘并忽略 `.meta`/`.sqlite`、嵌套文件夹、非法 kind 与缺标记回滚） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 全部阶段 `ALL PASSED`，页面错误 0（版本断言 1.10.0；新增步骤 22：模板 ZIP 导出、提示词复制剪贴板校验、粘贴含代码围栏文本包导入、正文与局部库落盘、点「打开《书名》」正文可见） | `.e2e\ai-template.zip`、`.e2e\09-ai-template.png` 等 |
| 免安装目录版 | `npm run build`（镜像变量 + `CSC_IDENTITY_AUTO_DISCOVERY=false`） | 生成 `release\win-unpacked\文火.exe`，目录 312,392,944 B（约 297.9 MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.10.0.exe`（95,836,521 B，约 95.8 MB，SHA-256 `9c37157e3da0ff7b151c635ca9f98e2a740dbbf0ac3f0f974b6c26d1c4b0ee7d`） | `release\` |
| 绿色便携包 | `release\portable-stage-1.10.0\Wenhuo-1.10.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后以 7zr 最高压缩 | 生成 `release\Wenhuo-1.10.0-Portable.7z`（78,795,537 B，约 78.8 MB，顶层 `Wenhuo-1.10.0-Portable/`，24 个文件，SHA-256 `a3ec102439d6efad5e7a00a5def6e89bfd202bb5020b5684d7a27c15473f98b0`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5 步 `ALL PASSED`（版本断言 1.10.0；新增 `aiTemplate:prompt` 返回含「文火 AI 书稿模板」与 `wenhuo-book.json` 的提示词断言） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.10.0](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.10.0) | 安装版与绿色版附件上传成功，匿名直链 HTTP 200；仓库 `private=false` | 发行版附件 `Wenhuo-Setup-1.10.0.exe`、`Wenhuo-1.10.0-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.10.0.exe` 与 `Wenhuo-1.10.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-17，V1.10.0）

1. 设计与规范：新增 `ADR-0012-AI书稿模板包与导入.md`（含 CONST-002 字面冲突说明、备选、最终选择、影响面、回滚）；`00_项目宪法.md` 升 1.2 将 CONST-002 改为「完全离线、零内置 AI」并明确本地纯文本模板边界；`01_术语表.md` 升 1.7 新增 TERM-44「AI 书稿模板包」、TERM-45「单文件文本包」，修复旧表 3 处字面 `\n`；更新 CONST-002 校验行与 REQ-054 描述。
2. 模板与后端：新增 `electron/templates/ai-book/` 9 个纯文本模板（说明、提示词、清单骨架、单文件包示例、空正文、卷纲、章纲、默认 `_types.json`、仅注释 `卡片清单.md`）；新增 `electron/services/aiTemplate.cjs`（路径安全、清单规范化、文本包解析、文件写入、工程根定位、空卡片判断）；`bookStore.createFromProject` 生成书稿与局部库 v3；`library.exportAiTemplate` 原子打包 ZIP、`importAiTemplate` 支持 ZIP/文件夹/文本包、复用 `parseCardTemplate` 与 `_types.json`、失败完整回滚；`main.cjs` 新增 5 个 `aiTemplate:*` IPC；`preload.cjs`、`api.ts` 同步。
3. 前端：`ShelfView.vue` 顶栏新增「AI 书稿模板」入口、弹窗键盘守卫与挂载；新增 `AiTemplateModal.vue` 三步流程条、导出 ZIP + 复制提示词、三页签导入、结果统计与「打开《书名》」；导入成功刷新书架。
4. 回归与发布：`npm run build:renderer` 成功（156 modules，index 246.84 kB / gzip 78.28 kB）；`node --test tests\storage.test.cjs` 13/13；`node tests\e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误，新增步骤 22）；`node tests\smoke-packaged.cjs` 5 步 `ALL PASSED`；`npm run check:repo` 输出 `PASS`；安装版与绿色便携版生成并上传 Gitee 发行版 `v1.10.0`。
5. 文档与素材：重渲染 V1.10.0 下载卡片；同步 README、CHANGELOG、AGENTS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31。

## 6. 任务清单状态

| 任务 | 状态 |
|---|---|
| 实现完整数据导出与导入（ZIP/文件夹） | 已完成 |
| 补齐测试、文档与打包 | 已完成 |
| 上传项目到 Gitee | 已完成（`https://gitee.com/azs_A/wenhuo-writer`，公开仓库，`master` 分支） |
| V1.5.0 章纲与大纲导出 | 已完成 |
| V1.6.0 设定卡片体系与关系图谱 | 已完成 |
| V1.7.0 卷纲与合并导出 | 已完成 |
| V1.8.0 写作台顺手度升级（命令面板 / 排版速调 / F1 / 模板复制粘贴） | 已完成 |
| V1.9.0 流畅度与写作手感升级（输入减负 / 分包 / 今日进度 / 章纲视图修复） | 已完成 |
| V1.10.0 AI 书稿模板包（导出模板 / 三种导入 / 回滚 / 发布） | 已完成 |