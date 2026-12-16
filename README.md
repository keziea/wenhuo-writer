<p align="center">
  <img src="docs/assets/readme/hero.png" alt="文火 Wenhuo Writer — 慢火熬字，长夜有灯" width="100%">
</p>

<p align="center">
  <a href="https://gitee.com/azs_A/wenhuo-writer/releases/download/v1.3.2/Wenhuo-Setup-1.3.2.exe"><img src="docs/assets/readme/download-setup.png" alt="下载文火 V1.3.2 安装程序（.exe，95.8 MB）" width="49%"></a>
  <a href="https://gitee.com/azs_A/wenhuo-writer/releases/download/v1.3.2/Wenhuo-1.3.2-Portable.7z"><img src="docs/assets/readme/download-portable.png" alt="下载绿色便携压缩包（.7z，78.8 MB）" width="49%"></a>
</p>

<p align="center">
  <a href="https://gitee.com/azs_A/wenhuo-writer/releases/download/v1.3.2/Wenhuo-Setup-1.3.2.exe"><b>立即下载安装版（.exe · 95.8 MB）</b></a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="https://gitee.com/azs_A/wenhuo-writer/releases/download/v1.3.2/Wenhuo-1.3.2-Portable.7z"><b>立即下载绿色便携版（.7z · 78.8 MB）</b></a>
</p>

<p align="center"><b>V1.3.2</b> · Windows 10 / 11 x64 · 完全离线 · 零 AI · 本地优先 · MIT</p>

> 点击上方卡片即可直接下载：**安装版**支持自选安装目录（选 `E:\` 或 `E:\Apps` 时自动在其中创建 `wenhuo-writer` 子文件夹并安装到该目录）并创建快捷方式；**绿色便携版**为免安装压缩包（`.7z`），解压到任意文件夹后双击 `文火.exe` 即可使用，不写注册表。
>
> 两个文件均托管在 [Gitee 发行版 v1.3.2](https://gitee.com/azs_A/wenhuo-writer/releases/tag/v1.3.2)；如果卡片未加载，可使用上面的文字链接。安装包尚未购买 Windows 代码签名证书，首次运行若出现 SmartScreen 提示，请点「更多信息 → 仍要运行」。

## 关于文火

**文火（Wenhuo Writer）** 是一款完全离线、零 AI、本地优先的 Windows 桌面小说写作软件。它不催你起名，不锁你的稿子，不替你写字，也不把你的文字传到任何地方——只负责把炉火拨旺，让你坐下来就能写。

每一本书都是一个独立的书稿文件夹，正文永远是标准 `.md` 文件；SQLite 只保存卷章索引与元数据，不保存正文。哪怕哪天软件打不开了，用记事本照样能打开你写下的每一个字。

## 界面一览

![炉火写作主题：紧凑章节头、正文左对齐、卷名与设定面板](docs/assets/readme/writer-ember.png)

*默认「炉火」暖色写作主题：章节头只有一行「第1章 + 可选章节名 + 当前卷」，正文紧贴其下，段落首行与章节头左对齐。*

![暖纸写作主题](docs/assets/readme/writer-parchment.png)

*「暖纸」主题：暖米黄纸页、深褐正文，像在台灯下写一页稿纸。*

![书架](docs/assets/readme/shelf.png)

*书架：封面、状态、字数、标签一目了然；支持卡片 / 列表、搜索、筛选、排序与归档区。*

![导出书稿](docs/assets/readme/export.png)

*导出书稿：整书 / 按卷勾选 / 按章勾选，四种标准格式：Markdown、TXT、EPUB 3、单文件 HTML。*

## 亮点功能

- **坐下就写**：启动直达书架；开新书时书名、封面、模板、路径全部可跳过，书名 / 卷名 / 章名可以永久留空，界面只显示「未命名书稿 / 第1卷 / 第1章」，绝不弹窗催促。
- **暖色炉火**：默认主题「炉火」取自深夜台灯与炭火，另有「暖纸 / 玄墨 / 雾白」；字体、字号、字重、行高、页边距与栏宽都可调。
- **紧凑章节头**：写作区顶部不再留一大块空白——「第1章」、可选章节名、当前卷标签和格式按钮排成一行，下一行直接开写；正文无首行缩进，左边缘与章节头对齐。
- **卷和卷名由你定**：想写几卷就点「新增一卷」；每卷行常显铅笔，双击或右键也能设置卷名，留空也可以。卷名会同步写入章节头与导出文件。
- **状态只是标签**：连载 / 搁置 / 完结随时切换，任何状态都不锁稿；完结之后照样可以改字、加章、移动。归档是独立字段，可随时恢复。
- **自动保存不掉字**：停笔 700ms 静默保存，关闭窗口时同步落盘当前章；本章 / 本卷 / 全书三档字数实时显示；支持专注模式与 Markdown 源码视图。
- **版本与检索**：自动 / 手动快照（每章最多 60 份，可预览回滚，回滚前自动留档）；跨卷全文检索与正则替换，替换前自动备份快照。
- **设定与灵感**：右侧辅助面板可建人物 / 势力 / 地点 / 道具设定卡（自定义字段），也可随手记灵感碎片并一键插入当前章末尾。
- **多格式、按范围导出**：支持 Markdown（`.md`）、纯文本（`.txt`）、EPUB 3（`.epub`）、单文件 HTML（`.html`）；范围可选整书、按卷（任选一卷或多卷合并）或按章（自由勾选章节），卷名与章节序号会原样写入。
- **完整数据迁移**：书架顶栏「数据迁移」把全部书稿（正文、局部库、设定、灵感、快照、封面）与软件设置打包成一个 ZIP；换电脑、重装或刷机后，从 ZIP 或解压后的文件夹一键导入，本机同编号书稿自动跳过，不覆盖现有内容。
- **彻底离线**：无 AI、无联网、无遥测、无自动更新、无外链字体与脚本；主进程默认拦截一切非本地请求。断网后所有功能照常可用。
- **目录树与回收站**：卷 / 章拖拽排序、跨卷移动、复制、重命名、删除；删除进入本书回收站，可恢复或彻底清理；支持把外部 `.txt` / `.md` 拖入写作页自动成章。

## 下载与安装

| 方式 | 文件 | 大小 | 说明 |
|---|---|---:|---|
| **安装版（推荐）** | `Wenhuo-Setup-1.3.2.exe` | 95.8 MB | 双击安装，可自选安装目录；选定目录后自动在其中创建 `wenhuo-writer` 子文件夹并安装到该目录，创建桌面与开始菜单快捷方式「文火」 |
| **绿色便携版** | `Wenhuo-1.3.2-Portable.7z` | 78.8 MB | 免安装，解压即用；Windows 11 可直接解压 `.7z`，旧版 Windows 请使用 7-Zip / WinRAR / Bandizip |

**第一次打开：**

1. 安装或解压后启动「文火」，首次进入书架。
2. 点右上角「开新书」——书名可以留空，直接点「开新书」就能开始写。
3. 在左侧目录树点「新增一卷」加卷，点卷行铅笔设卷名；在编辑器顶部「第1章」后面写章节名（可不写），下面直接敲正文。
4. 换电脑 / 重装前，在书架顶栏点「数据迁移」→「导出完整数据（ZIP）」，把生成的 ZIP 带到新环境，再从同一入口导入即可恢复全部书稿与设置。

<details>
<summary>文件校验值（SHA-256）</summary>

| 文件 | SHA-256 |
|---|---|
| `Wenhuo-Setup-1.3.2.exe` | `76ca6ab7f87fca2079e333a434dd0aaf038929019e309f8f6cc8107a36df3f76` |
| `Wenhuo-1.3.2-Portable.7z` | `cf8dc9f47b1daa592238fb9eb4e04a76fc1923d28abaf05eb048838803bc3b49` |

</details>

## 更新与修复记录

> 每次版本更新与问题修复都会按时间倒序追加在这里，同时同步到 [`CHANGELOG.md`](CHANGELOG.md) 与 Gitee 发行版说明。

### V1.3.2 · 2026-12-16

**修复**
- 修复左侧目录树卷与章层级不直观的问题：章行相对卷行向右缩进 13px，并配合左侧层级导轨与选中态高亮，让「这一章属于哪一卷」一眼可辨；侧栏宽度、36px 行高与虚拟滚动保持不变。
- 暖色炉火主题下的目录层级同步生效，长章节名仍然自动省略，字数与更多按钮不会挤压错位。

**优化**
- 端到端回归新增目录缩进断言（章行相对卷行缩进量与导轨间距），防止后续改动破坏卷章层级。
- 安装版与绿色便携版同步升级为 V1.3.2，重新生成并更新 SHA-256 校验值。

### V1.3.1 · 2026-12-16

**修复**
- 修复 Windows 安装向导自选安装位置后不会自动创建软件英文名目录的问题：现在选择 `E:\`、`E:\Apps` 等任意位置后，安装程序会自动在所选目录内创建 `wenhuo-writer` 子文件夹，并把软件安装到该子文件夹（例如 `E:\wenhuo-writer`、`E:\Apps\wenhuo-writer`）。
- 已选择 `wenhuo-writer` 目录（含默认安装目录）时不会重复追加；兼容盘符根目录、末尾反斜杠与大小写差异。

**优化**
- 新增自定义 NSIS 安装脚本 `build/installer.nsh`：在目录页离开时规范化安装路径，同时保留 electron-builder 安装前的兜底校验。
- 安装版与绿色便携版同步升级为 V1.3.1，重新生成并更新 SHA-256 校验值。

### V1.3.0 · 2026-12-16

**新增**
- 完整数据导出与导入：书架顶栏新增「数据迁移」，可导出全部书稿与设置的完整 ZIP，支持从 ZIP 或解压后的文件夹导入；恢复主题、排版、快捷键等设置，本机已有同编号书稿自动跳过。
- 导入安全校验：ZIP 解压前逐条检查路径，拒绝绝对路径、盘符与 `..` 路径穿越，限制条目数与解压体积；数据先解压到临时目录并在结束后清理。
- Gitee 发行版提供「安装版 `.exe`」与「绿色便携版 `.7z`」两种下载，README 顶部一键直达。

**修复**
- 修复 Windows 下导入书稿时 `fs.cpSync` 复制含 `.book.sqlite` 的目录会触发原生崩溃（`0xC0000409`）的问题，改为自研递归复制 `copyDirRecursive`。
- 修复自动保存与数据导入后书架缓存不同步的问题：导入完成后原地刷新书架与设置，无需重启软件。

**优化**
- 打包体积优化：仅保留 `zh-CN` / `en-US` 语言包，并在打包后裁剪 sql.js 无关运行文件；安装包由约 110 MB 降至 95.8 MB，另提供 78.8 MB 的 `.7z` 绿色包。
- 仓库公开化并重做 README：下载区置顶、补充界面截图、功能说明与持续更新的修复记录；发布前增加仓库清洁检查，确保仓库只含软件源码与演示素材，不含任何用户书稿或数据。

### V1.2.1 · 2026-12-16

**修复**
- 修正正文首行 `2em` 缩进导致正文相对章节头向右缩进、左侧出现空洞的问题；现在段落首行无缩进，与「第N章」左边缘对齐。
- 端到端测试新增加齐断言（`text-indent` 小于 1px、首行左缘与章节头偏差不超过 2px），防止回归。

### V1.2.0 · 2026-12-16

**新增**
- 写作页紧凑章节头：移除顶部大块留白与独立格式条，「第N章 + 可选章节名 + 当前卷 + 格式按钮」单行排列，正文紧贴其下直接开写。
- 卷名设置与自由加卷：卷行固定显示「第N卷」，常显铅笔可改名，侧栏底部「新增一卷」；写几卷完全由作者决定。
- 多格式导出：Markdown / 纯文本 / EPUB 3 / 单文件 HTML；支持整书、按卷多选、按章勾选三种导出范围。

**修复**
- 修复 EPUB 导出中 `mimetype` 被 `adm-zip` 默认排序到后面导致不合规的问题；现在 `mimetype` 始终为首项且不压缩。
- 收紧导出弹窗间距，减少 1080p 屏幕下的滚动操作。

### V1.1.0 · 2026-12-16

**新增**
- 品牌重塑为「文火」（Wenhuo，慢火熬字，长夜有灯），新增品牌标识与多尺寸应用图标。
- 新增默认暖色主题「炉火」与暖纸主题「暖纸」，共四套主题；书架新增炉火、陶土等四套暖调封面渐变。

**修复**
- 兼容旧版设置中的 `paper` 主题键，自动迁移为 `parchment`（暖纸），旧书稿不受影响。

### V1.0.0 · 2026-12-16

**首个完整版本**
- 书架与书稿管理、开新书与书稿隔离、三栏写作页、目录树拖拽、回收站、自动保存与字数统计。
- 版本快照与回滚、全书检索与正则替换、设定卡片与灵感碎片、自动备份与手动 ZIP 备份、外部 txt/md 拖入成章。
- 四套主题（原玄墨 / 宣纸 / 雾白，后在 V1.1.0 升级为四主题）、排版调节、15 条自定义快捷键、完全离线拦截。
- 存储层测试、Electron 端到端冒烟测试与 Windows NSIS 安装包。

## 数据存放与隐私

| 数据 | 位置 |
|---|---|
| 书稿正文 | `<书稿文件夹>\01_正文\第NN卷\第NNNN章.md` |
| 书稿索引（不含正文） | `<书稿文件夹>\.meta\book.sqlite` |
| 设定 / 灵感 | `<书稿文件夹>\02_设定资料\*.json`、`03_灵感碎片池\*.json` |
| 快照 / 自动备份 | `<书稿文件夹>\04_导出备份\版本快照\`、`04_导出备份\自动备份\` |
| 全局设置与书稿列表 | `%APPDATA%\wenhuo-writer\library.sqlite`、`window-state.json`、`database-backups\` |

- 默认书稿目录是 `文档\文火书稿`，可在开新书时或设置里修改。
- 整目录复制 `<书稿文件夹>` 到另一台电脑，在书架点「导入书稿」即可继续写。
- **本仓库只包含软件源码、文档与虚构演示截图，不包含任何用户书稿、数据库、设置或备份数据**；`.gitignore` 与 `npm run check:repo` 会同时检查当前文件与 Git 历史，阻断用户数据与安装包入库。

## 从源码运行与构建

环境：Windows 10/11 x64、Node.js ≥ 20（已验证 v22.23.2）、npm ≥ 10（已验证 10.9.8）；不需要 Rust。

```powershell
git clone https://gitee.com/azs_A/wenhuo-writer.git
cd wenhuo-writer
npm install
npm run dev                    # 开发模式：Vite (127.0.0.1:5173) + Electron
npm test                       # 存储层测试（tests\storage.test.cjs，7 项）
npx vite build                 # 仅构建渲染层到 dist/
node tests\e2e.cjs             # Electron 端到端冒烟（21 阶段，隔离 .e2e/）
npm run build                  # 免安装目录版 → release\win-unpacked\文火.exe
node tests\smoke-packaged.cjs  # 打包产物冒烟（4 步，隔离 .e2e-packaged/）
npm run icon                   # 由 build\icon.svg 生成图标
npm run dist                   # NSIS 安装包 → release\Wenhuo-Setup-1.3.2.exe
npm run check:repo             # 检查 Git 当前文件与历史不含用户数据/二进制
```

国内网络首次安装或打包时，可设置镜像环境变量：

```powershell
$env:ELECTRON_BUILDER_BINARIES_MIRROR = 'https://npmmirror.com/mirrors/electron-builder-binaries/'
$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
```

更多迁移步骤、故障排查与编码约定见 [`docs/L2_实现/23_开发与构建手册.md`](docs/L2_实现/23_开发与构建手册.md)。

## 技术栈

| 层 | 选型 |
|---|---|
| 桌面壳 | Electron 37（`contextIsolation` + `sandbox` + 离线拦截） |
| 渲染层 | Vue 3 + Pinia + TypeScript + Vite 7 |
| 编辑器 | ProseMirror + prosemirror-markdown（轻预览），textarea（源码视图） |
| 数据 | sql.js（SQLite WASM）、标准 Markdown 文件、JSON、adm-zip |
| 测试 | node:test（存储层）、playwright-core（Electron 端到端与打包产物冒烟） |
| 打包 | electron-builder（win x64，NSIS + 免安装目录版） |

> 选型说明：原规格倾向 Tauri + Rust + WebView2，但交付环境无 Rust 工具链，故采用 Electron，并在 `docs/L0_宪法/adr/ADR-0002-桌面技术栈选型Tauri与Electron.md` 如实记录对比、影响与回滚路径。

## 文档导航

| 入口 | 用途 |
|---|---|
| [`docs/INDEX.md`](docs/INDEX.md) | 全部文档的一句话摘要、状态与行数（唯一事实源索引） |
| [`docs/L3_使用/30_用户操作手册.md`](docs/L3_使用/30_用户操作手册.md) | 面向作者：书架、写作、卷名、导出、数据迁移与常见问题 |
| [`docs/L3_使用/31_快捷键与备份恢复.md`](docs/L3_使用/31_快捷键与备份恢复.md) | 15 条默认快捷键、自动保存、快照与整机恢复步骤 |
| [`CHANGELOG.md`](CHANGELOG.md) | 完整版本变更日志 |
| [`KNOWN_ISSUES.md`](KNOWN_ISSUES.md) | 已知问题、折衷与待办优先级 |
| [`AGENTS.md`](AGENTS.md) | AI / 新开发者接手须知、硬性约束与同步流程 |

## 许可

MIT License（见 [`LICENSE`](LICENSE) 与 `package.json`）。仓库地址：[https://gitee.com/azs_A/wenhuo-writer](https://gitee.com/azs_A/wenhuo-writer)。