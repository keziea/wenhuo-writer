# PROGRESS.md — 状态台账

| 字段 | 内容 |
|---|---|
| 更新日期 | 2026-12-17 |
| 当前版本 | 文火 V1.9.0（`package.json`：`1.9.0`） |
| 当前阶段 | V1.9.0 流畅度与写作手感升级（FEAT-055 / REQ-068 / ADR-0011）：停止输入期每键回写章节/卷索引，本卷与全书字数用差量补偿；ProseMirror 序列化 80ms 节流 + `editorBridge.flushPendingEdit` 强制冲刷 + `pendingWordCount` 缓存去掉重复统计；Vite `manualChunks` 拆分 vue/editor/vendor 长缓存包；底栏新增「今日 N / 目标」进度（localStorage 自然日统计）与设置每日字数目标 `dailyGoal`（默认 2000）；修复章纲视图点当前章回正文、章纲/卷纲插入正文自动切回预览；不改数据库 schema 与书稿文件格式；代码、回归、文档、双形态打包与 Gitee 发行版同步完成 |
| 阻塞项 | 无 |

## 1. 编号完成情况

| 编号族 | 范围 | 总数 | 已完成 | 进行中 | 未开始 | 说明 |
|---|---|---:|---:|---:|---:|---|
| REQ | REQ-001 → REQ-068 | 68 | 68 | 0 | 0 | 逐条验收标准见 `docs/L1_规格/10_需求规格说明书.md`；REQ-068 为 V1.9.0 流畅度与写作手感升级；REQ-050 物理高刷实测证据待补（KI-001） |
| FEAT | FEAT-001 → FEAT-055 | 55 | 55 | 0 | 0 | V0.1 18 条、V0.2 7 条、V0.3 4 条、V0.4 7 条、V1.0 9 条、V1.2 3 条、V1.3 1 条、V1.4 1 条、V1.5 1 条、V1.6 1 条、V1.7 1 条、V1.8 1 条、V1.9 1 条；FEAT-055 为 V1.9.0 新增 |
| 下一步功能编号 | — | — | — | — | — | 无未完成功能；新增功能从 FEAT-056 起、新增需求从 REQ-069 起登记 |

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
| V1.8.0 | FEAT-054：命令面板（`CommandPalette.vue`，Ctrl+K 或顶栏「跳转」，分「快捷动作/卷纲/跳转到章节」，搜索与 ↑/↓/Enter/Esc 键盘操作，进 `modalStack`）；Aa 排版速调浮层（`QuickStylePopover.vue`，四主题/字号 14–28/行距 1.7·1.9·2.15/栏宽 680·760·860 即时生效并自动保存、恢复默认、点外/Esc 关闭）；快捷键与写作小贴士（`ShortcutsHelp.vue`，F1 或顶栏信息图标，读取当前自定义绑定）；章纲/卷纲工具条「复制模板/粘贴」（剪贴板纯文本 IPC `clipboard:writeText/readText`，粘贴走既有 700ms 自动保存）；空状态「新建第一章」；默认快捷键 15 → 17 条（`open-command`、`open-help`）且旧设置自动补键；`Wenhuo-Setup-1.8.0.exe` 与 `Wenhuo-1.8.0-Portable.7z` | 已完成 | 构建 + 存储测试 12/12 + 端到端全部检查点（含 17f）+ 打包冒烟 5 步 + 仓库审计 + Gitee 发行版附件验证 |
| V1.9.0 | FEAT-055：输入性能（`queueSave`/`queueOutlineSave`/`queueVolumeOutlineSave` 停止每键回写索引，`liveWordDelta` 差量补偿本卷/全书字数；ProseMirror 80ms 序列化节流 + `editorBridge.flushPendingEdit` 在切章/保存/关窗/销毁前冲刷 + `pendingWordCount` 复用；Vite `manualChunks` 拆分 vue/editor/vendor）；今日写作进度（底栏 `.daily-goal` 进度条 + 本机 localStorage `wenhuo:daily-words` 自然日统计）与 `dailyGoal` 每日目标设置（默认 2000，0–20000，设置弹窗 0–10000 滑杆）；修复当前章行退出章纲、章纲/卷纲灵感插入自动切回预览；`Wenhuo-Setup-1.9.0.exe` 与 `Wenhuo-1.9.0-Portable.7z` | 已完成 | 构建 + 存储测试 12/12 + 端到端全部检查点（含 17g）+ 打包冒烟 5 步 + 仓库审计 + Gitee 发行版附件验证 |

## 3. 文档完成情况

| 层级 | 文档 | 状态 |
|---|---|---|
| 根 | `AGENTS.md`、`PROGRESS.md`、`CHANGELOG.md`、`KNOWN_ISSUES.md`、`README.md`、`CHANGELOG_ARCHIVE.md` | 已完成（V1.9.0 已同步） |
| 索引 | `docs/INDEX.md` | 已完成（22 份 docs 与行数已重算） |
| L0 | `00_项目宪法.md`、`01_术语表.md`、`ADR-0001` → `ADR-0011` | 已完成（术语表升 1.6 增 TERM-43「今日写作进度」；新增 ADR-0011；宪法正文未改） |
| L1 | `10_需求规格说明书.md`、`11_功能清单.md`、`12_版本路线图.md` | 已完成（版本号同步 V1.9.0，新增 REQ-068 / FEAT-055） |
| L2 | `20_技术架构.md`、`21_数据结构与文件规范.md`、`22_视觉与交互规范.md`、`23_开发与构建手册.md` | 已完成（版本、产物与测试口径同步 V1.9.0；20 增 V1.9 性能链路与分包；21 注明本版无 schema 变更、`dailyGoal` 为界面设置；22 增底栏今日进度与目标设置视觉/交互；23 更新 V1.9.0 产物体积与 SHA） |
| L3 | `30_用户操作手册.md`、`31_快捷键与备份恢复.md` | 已完成（版本号、今日写作进度与每日目标、章纲视图两处修复说明同步 V1.9.0） |

## 4. 验证记录（本轮 V1.9.0 最终回归）

| 项 | 命令/方式 | 结果 | 产物/证据 |
|---|---|---|---|
| 渲染层构建 | `npx vite build` | 成功，153 modules transformed；分包输出 `index 235.55 kB (gzip 74.98 kB)`、`editor 226.88 kB`、`vendor 102.08 kB`、`vue 78.89 kB`，原 >500 kB 主包告警消除 | `dist/` |
| 存储层测试 | `node --test tests\storage.test.cjs` | 12/12 通过（新增 `dailyGoal` 默认 2000、0/负数归 0、5000 保留、999999 截到 20000 断言） | 命令行输出 |
| 端到端冒烟 | `node tests\e2e.cjs` | 全部阶段 `ALL PASSED`，页面错误 0（版本断言 1.9.0；新增 17g：底栏默认目标 2,000、输入保存后今日字数增长并写入 localStorage、落盘后侧栏当前章字数与底栏一致、章纲视图点当前章行回正文预览、章纲视图点灵感插入正文自动切回预览并保存） | `.e2e\*.png`、`.e2e\export-outline.md`、`.e2e\full-data.zip` |
| 免安装目录版 | `npm run build` | 生成 `release\win-unpacked\文火.exe`，目录 312,328,001 B（约 297.9 MB） | `release\win-unpacked` |
| 安装包打包 | `npm run dist`（镜像变量 + `build/installer.nsh`） | 生成 `release\Wenhuo-Setup-1.9.0.exe`（95,821,737 B，约 95.8 MB，SHA-256 `5a8c8db603f8580fe6e1c8e2a474a4feb74cbc87af716e41950aafa153aba397`） | `release\` |
| 绿色便携包 | `release\portable-stage-1.9.0\Wenhuo-1.9.0-Portable`（复制自 `win-unpacked`，去 `debug.log`），预建 `_tmp` 后在 stage 目录以 7zr 最高压缩 | 生成 `release\Wenhuo-1.9.0-Portable.7z`（78,787,058 B，约 78.8 MB，顶层目录 `Wenhuo-1.9.0-Portable/`，24 个文件，SHA-256 `6e5fcf415e22c47d54134e7b105d8aa433705b84b2e16867b5cc75d7891ab29b`） | `release\` |
| 打包产物冒烟 | `node tests\smoke-packaged.cjs` | 5 步 `ALL PASSED`（版本断言 1.9.0；补打包版底栏 `.daily-goal` 显示「今日」与默认目标 2,000、保存后 localStorage 今日字数 > 0 断言） | `.e2e-packaged\` |
| 仓库清洁审计 | `npm run check:repo`（`GIT_EXE` 指向便携 MinGit） | `PASS`：当前文件与 Git 历史均不含用户书稿/数据库/设置/备份/安装包 | 命令行输出 |
| Gitee 公开发布 | 公开仓库 + 发行版 [v1.9.0](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.9.0) | 安装版与绿色版附件上传成功，匿名直链 HTTP 200；仓库 `private=false` | 发行版附件 `Wenhuo-Setup-1.9.0.exe`、`Wenhuo-1.9.0-Portable.7z` |

> 说明：上表为本轮最终构建后的实际执行结果；历史安装包与绿色包为旧版产物（`.gitignore` 已排除，不上传源码仓库）；当前交付物为 `Wenhuo-Setup-1.9.0.exe` 与 `Wenhuo-1.9.0-Portable.7z`。

## 5. 本轮改动摘要（2026-12-17，V1.9.0）

1. 设计与规范：新增 `ADR-0011-流畅度与写作手感升级.md`（背景、备选、选择、影响面、回滚）；`01_术语表.md` 升 1.6 新增 TERM-43「今日写作进度」并补底栏固定文案；`00_项目宪法.md` 未改。
2. 性能链路：`stores/app.ts` 新增 `liveWordDelta` 差量补偿（`currentVolumeWords`/`bookWords`），`queueSave`/`queueOutlineSave`/`queueVolumeOutlineSave` 停止每键调用 `updateChapterInBook`/`updateVolumeInBook`，落盘后统一回填；`flushSave` 增 `pendingWordCount` 缓存并在切章/重载/外部刷新/失败恢复时同步清空或回填；`EditorPane.vue` 新增 `pendingDoc` 80ms 节流 `commitPendingDoc`，`editorBridge` 新增 `flushPendingEdit`（`destroyEditor`、`onBeforeUnmount`、`flushSave` 顶部、`WriterView` `onBeforeUnload` 调用）；`vite.config.ts` 增加 `manualChunks` 拆分 `vue`/`editor`/`vendor`。
3. 写作手感与修复：`stores/app.ts` 增加 `todayWords`/`dailyGoal`、`addDailyWords`、`syncTodayWordsDate`（`localStorage` 键 `wenhuo:daily-words`，自然日归零；`flushSave` 成功后按 `res.wordCount − prevWords` 正增量累计）；`AppSettings.dailyGoal` 默认 2000、主进程 `_normalizeSettings` 规范 0–20000；`SettingsModal.vue` 字体与排版分组新增 0–10000 步进 100 的目标滑杆与说明；`EditorPane.vue` 底栏 `.daily-goal` 进度条与窄屏适配，并修复 `insertTextAtEnd` 在章纲/卷纲视图先切回预览再插入；`selectChapter` 只有在点击当前章行且处于章纲时回预览，切其它章保留章纲视图。
4. 回归与发布：`node --test tests\storage.test.cjs` 12/12、`node tests\e2e.cjs` 全部阶段 `ALL PASSED`（0 页面错误，新增 17g）、`npx vite build` 成功（153 modules 分包）、`node tests\smoke-packaged.cjs` 5 步 `ALL PASSED`、`npm run check:repo` 输出 `PASS`；安装版与绿色便携版生成并上传 Gitee 发行版 `v1.9.0`。
5. 文档与素材：重渲染 V1.9.0 下载卡片；README、CHANGELOG、AGENTS、KNOWN_ISSUES、docs/INDEX 与 10/11/12/20/21/22/23/30/31 同步。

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
| V1.9.0 流畅度与写作手感升级（输入减负、构建分包、今日写作目标与章纲视图修复） | 已完成 |