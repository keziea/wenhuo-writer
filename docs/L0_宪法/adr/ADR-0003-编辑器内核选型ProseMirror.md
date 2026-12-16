# ADR-0003 编辑器内核选型 ProseMirror

| 字段 | 内容 |
|---|---|
| 文档ID | ADR-0003 |
| 文档版本 | 1.1 |
| 对应软件版本 | 文火 V1.1.0 |
| 最后更新日期 | 2026-12-16 |
| 关联需求/功能编号 | REQ-028、REQ-029、REQ-030、REQ-035、REQ-038、REQ-050；FEAT-014、FEAT-015、FEAT-040 |

## 1. 背景

编辑器需要同时满足：作者写小说时的舒适中文排版输入；保存为标准 Markdown 文件；高刷屏下增量更新而非整页重绘；可直接切换到源码视图编辑 Markdown；支持加粗、斜体、标题、引用等轻量格式；并能精确计算字数与回滚快照。

## 2. 备选方案

| 方案 | 优点 | 缺点 | 结论 |
|---|---|---|---|
| A. 纯 textarea | 实现简单、输入最快、天然 Markdown 源码 | 无排版预览、无格式快捷键回显、无法局部装饰与占位提示 | 仅保留为「源码视图」，不作主编辑器 |
| B. contenteditable 自研 | 依赖少 | 选区/撤销/输入法/粘贴清理需长期打磨，易出兼容问题 | 否决 |
| C. TipTap（ProseMirror 封装） | 上手快、扩展多 | 额外抽象层与依赖，Markdown 双向与事务控制不如直接使用内核直接 | 否决，直接用内核 |
| D. ProseMirror + prosemirror-markdown | 事务驱动增量更新、DOM 局部更新、撤销栈成熟、schema 可序列化为标准 Markdown、可插入装饰（空段落占位） | 需自行处理 Markdown 往返细节与空文档兜底 | 采纳为轻预览内核 |

## 3. 最终选择

1. 轻预览视图使用 `prosemirror-state` / `prosemirror-view` / `prosemirror-history` / `prosemirror-keymap` / `prosemirror-commands` / `prosemirror-markdown` 默认 schema。
2. 读取 Markdown 时用 `defaultMarkdownParser.parse`，空文本或用回退逻辑生成空段落；保存时用 `defaultMarkdownSerializer.serialize`，规范化为尾部单换行、去除行尾多余空白。
3. 输入通过 `dispatchTransaction` 只更新变更事务；`docChanged` 时序列化并调用 `store.queueSave(markdown, countWords(markdown))`，不重建整个应用或整个编辑器。
4. 源码视图使用独立 `textarea`，与轻预览共用 store 内容；切换前先 `flushSave()`，切换后由 `contentRevision` 重建对应视图。
5. 格式工具条仅在轻预览显示：加粗（Ctrl+B）、斜体（Ctrl+I）、二级标题、正文、引用；撤销/重做走 ProseMirror history。
6. 空段落占位由 ProseMirror decoration 实现（`.pm-empty::before` 提示文案）。

## 4. 影响面

| 影响对象 | 影响 |
|---|---|
| `src/components/EditorPane.vue` | 编辑器视图创建、销毁、watch 章节/修订号、工具条、源码同步、灵感插入 |
| `src/stores/app.ts` | `queueSave` 700ms 防抖、`flushSave` 串行保存、`contentRevision` 外部刷新 |
| `src/utils/wordCount.ts` 与 `electron/services/text.cjs` | 字数算法前后端镜像，确保显示与保存一致 |
| 性能 | 输入仅触发 ProseMirror 局部 DOM 更新；长文不整页重排 |

## 5. 回滚方式

源码视图本就是 textarea，若 ProseMirror 出现阻断性缺陷，可将默认编辑模式临时切换为 `source`（`store.editorMode` 默认值）继续写作，正文仍以标准 Markdown 落盘；修复后再解锁轻预览。彻底更换内核需新增 ADR 并保留 Markdown 导入导出兼容。

## 6. 已实现 / 未实现

| 已实现 | 未实现 |
|---|---|
| ProseMirror 轻预览、Markdown 往返序列化、事务增量保存、空段落占位、撤销重做、加粗/斜体快捷键、格式工具条、源码视图切换与外部内容重载。 | 未实现图片粘贴/拖入上传、表格与脚注编辑、Markdown 语法高亮、多光标与协同编辑；这些不在 V1.1.0 范围。 |