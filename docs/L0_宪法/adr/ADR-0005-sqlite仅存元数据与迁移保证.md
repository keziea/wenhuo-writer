# ADR-0005 sqlite 仅存元数据与迁移保证

| 字段 | 内容 |
|---|---|
| 文档ID | ADR-0005 |
| 文档版本 | 1.1 |
| 对应软件版本 | 文火 V1.1.0 |
| 最后更新日期 | 2026-12-16 |
| 关联需求/功能编号 | REQ-054、REQ-055、REQ-056、REQ-057；FEAT-009、FEAT-044 |

## 1. 背景

文火用 sqlite 保存设置、书稿注册表、卷章索引、字数、时间与快照索引，以支持书架列表、搜索、排序与统计。正文已由 ADR-0001 锁定为独立 Markdown 文件。需要回答三个问题：数据库存什么、表结构如何演进、三年前开的旧书稿在新版本中如何仍能正常打开。

## 2. 备选方案

| 方案 | 做法 | 优点 | 缺点 | 结论 |
|---|---|---|---|---|
| A. 每本书一个局部库，设置与路径放全局库 | `library.sqlite` + 每本书 `.meta/book.sqlite` | 单本可随目录整体迁移；全局库很小；隔离损坏 | 需维护两套迁移与注册表路径校验 | 采纳 |
| B. 单一全局库存所有书的元数据 | 所有表集中在 `library.sqlite` | 查询简单 | 复制书稿文件夹无法带走自己的卷章索引；换机导入缺元数据 | 否决 |
| C. 不用数据库，全部 JSON 索引 | 每本书 json | 无 sqlite 依赖 | 检索/排序/一致性事务弱 | 否决 |

## 3. 最终选择

1. **全局库** `userData/library.sqlite` 仅含：`schema_meta`、`app_settings`（键值）、`book_registry`（书稿 ID、文件夹路径、加入与最近打开时间）。不存书稿正文、卷章内容、卡片或灵感内容。
2. **局部库** `<书稿文件夹>/.meta/book.sqlite` 仅含：`schema_meta`、`book_info`、`volumes`、`chapters`、`snapshots` 与索引。`chapters` 只有 `content_path` 与 `word_count`，`snapshots` 只有 `file_path`，均无正文字段。
3. 两套库都使用 `schema_meta(id=1, schema_version, updated_at)` 记录结构版本。当前 `GLOBAL_SCHEMA_VERSION = 1`、`BOOK_SCHEMA_VERSION = 1`。
4. 迁移由 `db.cjs` 的 `runMigrations(db, kind, { beforeUpgrade })` 顺序执行：
   - 读取当前版本；若 `version > current`，抛出 `SCHEMA_TOO_NEW`，提示升级软件后再打开，不破坏现有数据。
   - 对每个 `version > 当前` 的迁移：先调用 `beforeUpgrade` 备份旧库文件（局部库备份到 `04_导出备份/数据库迁移备份/book-v旧版本-时间.sqlite`；全局库备份到 `userData/database-backups/library-v旧版本-时间.sqlite`），再 `BEGIN` → `up(db)` → 写入新 `schema_version` → `COMMIT`；异常 `ROLLBACK` 并抛错。
5. 迁移完成后由 `persistDatabase` 以「临时文件 + rename」原子写回磁盘。
6. 每次打开书稿都会运行 `BOOK_SCHEMA_V1` 的幂等建表（`CREATE TABLE IF NOT EXISTS`）并校验版本，因此旧书稿文件夹无需手工操作即可打开；升级前必然留下数据库副本。

## 4. 三年前旧书稿兼容保证

| 场景 | 行为 | 保证方式 |
|---|---|---|
| 旧书稿是 v1 结构、新软件仍为 v1 | 直接打开，按 `IF NOT EXISTS` 校验 | `runMigrations` 返回当前版本 |
| 旧书稿是 v1，新软件升到 vN | 打开时自动顺序迁移到 vN | 迁移表逐版本 `up`；先复制旧库到迁移备份目录；事务失败回滚 |
| 新软件创建的高版本书稿在旧软件打开 | 拒绝打开并明确报错，不破坏数据 | `version > current` 抛 `SCHEMA_TOO_NEW` |
| 目录被复制到新路径 | 通过 `books:import` 重新登记路径，局部库随目录同行 | `importBookFolder` 检查 `.meta/book.sqlite` 并更新/插入 `book_registry` |
| 单本书稿数据库损坏 | 书架跳过它并保留其余书稿，不整体崩溃 | `Library.listBooks()` 逐本 try/catch 记录警告 |

## 5. 影响面

| 影响对象 | 影响 |
|---|---|
| `electron/services/db.cjs` | DDL 常量、迁移执行器、原子持久化、WASM 路径解析（含 asar.unpacked） |
| `electron/services/bookStore.cjs`、`library.cjs` | 打开时调用迁移；升级前备份回调 |
| `21_数据结构与文件规范.md` | 完整 DDL、字段说明与迁移操作手册 |
| 测试 | `tests/storage.test.cjs` 校验 `schema_version=1`、两库分离、复制目录后重新打开完整 |

## 6. 回滚方式

1. 数据库迁移失败时事务自动回滚，旧库保持原版本不变；必要时用升级前备份文件覆盖回 `book.sqlite` / `library.sqlite`。
2. 应用回退到旧版本前，若书稿已被升级到更高 `schema_version`，旧版本会以 `SCHEMA_TOO_NEW` 拒绝打开而非损坏数据；此时需使用新版本或手动恢复迁移备份。
3. 正文 `.md` 文件从不依赖数据库版本，可直接用任意文本编辑器读取与备份。

## 7. 已实现 / 未实现

| 已实现 | 未实现 |
|---|---|
| 全局库/局部库完整 DDL、`schema_version`、顺序迁移执行器、迁移前备份、原子写盘、`SCHEMA_TOO_NEW` 保护；sql.js WASM 在开发与打包路径解析；存储层与端到端测试通过。 | 当前只有 v1 基线，尚未有真实 v2 迁移函数可执行；未提供图形化「从 `.md` 重建损坏数据库」向导；未实现自动清理历史迁移备份。 |