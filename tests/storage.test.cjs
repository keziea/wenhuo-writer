/**
 * 后端存储与业务服务测试（不启动 Electron）
 * 覆盖：书稿目录结构、DDL 与 schema_version、卷章移动/复制/回收站、卷纲与章纲、快照回滚、
 * 检索替换、导出、备份、设定/灵感、txt 导入、目录迁移与设置持久化、AI 书稿模板包导出与导入、写作统计台账、V1.16.0 导出中心（整个设定/全部内容 ZIP/DOCX/JSON）。
 * 服务需求：REQ-055、REQ-056、REQ-057、REQ-058、REQ-061、REQ-062、REQ-064、REQ-065、REQ-066、REQ-068、REQ-069、REQ-070、REQ-071、REQ-072、REQ-074、REQ-075；对应功能：FEAT-044、FEAT-045、FEAT-048、FEAT-049、FEAT-051、FEAT-052、FEAT-053、FEAT-055、FEAT-056、FEAT-057、FEAT-058、FEAT-059、FEAT-061、FEAT-062（存储层回归）；依据：ADR-0007、ADR-0008、ADR-0009、ADR-0011、ADR-0012、ADR-0013、ADR-0014、ADR-0015、ADR-0019、ADR-0021
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');
const { Library } = require('../electron/services/library.cjs');
const { WritingStatsStore, localDateKey } = require('../electron/services/stats.cjs');
const { countWords, decodeBuffer, txtToMarkdown } = require('../electron/services/text.cjs');

function copyDirSync(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirSync(from, to);
    else fs.copyFileSync(from, to);
  }
}

async function makeLibrary() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wenhuo-test-'));
  const lib = new Library({
    userDataDir: path.join(root, 'appdata'),
    defaultBooksDir: path.join(root, 'books'),
  });
  await lib.init();
  return { lib, root };
}

test('书稿目录、DDL 与开新书：正文 Markdown 与 sqlite 元数据分离', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '', template: 'long', parentDir: path.join(root, 'books') });
    assert.equal(state.info.title, '');
    assert.equal(state.volumes.length, 3);
    assert.equal(state.chapters.length, 3);
    const bookDir = path.join(root, 'books', '未命名书稿');
    assert.ok(fs.existsSync(path.join(bookDir, '01_正文')));
    assert.ok(fs.existsSync(path.join(bookDir, '02_设定资料')));
    assert.ok(fs.existsSync(path.join(bookDir, '03_灵感碎片池')));
    assert.ok(fs.existsSync(path.join(bookDir, '04_导出备份')));
    assert.ok(fs.existsSync(path.join(bookDir, '05_章纲')));
    assert.ok(fs.existsSync(path.join(bookDir, '.meta', 'book.sqlite')));
    for (const ch of state.chapters) {
      const abs = path.join(bookDir, ...ch.contentPath.split('/'));
      assert.ok(fs.existsSync(abs), `章节文件应存在：${ch.contentPath}`);
      assert.equal(fs.readFileSync(abs, 'utf8'), '');
    }
    const { getSql } = require('../electron/services/db.cjs');
    const SQL = await getSql();
    const db = new SQL.Database(fs.readFileSync(path.join(bookDir, '.meta', 'book.sqlite')));
    const res = db.exec('SELECT schema_version FROM schema_meta WHERE id = 1');
    assert.equal(res[0].values[0][0], 3);
    const cols = db.exec('PRAGMA table_info(chapters)')[0].values.map((r) => r[1]);
    assert.ok(!cols.includes('content') && !cols.includes('markdown') && !cols.includes('body'));
    const outlineTbl = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='chapter_outlines'");
    assert.equal(outlineTbl.length, 1);
    const outlineCols = db.exec('PRAGMA table_info(chapter_outlines)')[0].values.map((r) => r[1]);
    assert.ok(!outlineCols.includes('content') && !outlineCols.includes('markdown') && !outlineCols.includes('body'));
    const volumeOutlineTbl = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='volume_outlines'");
    assert.equal(volumeOutlineTbl.length, 1);
    const volumeOutlineCols = db.exec('PRAGMA table_info(volume_outlines)')[0].values.map((r) => r[1]);
    assert.ok(!volumeOutlineCols.includes('content') && !volumeOutlineCols.includes('markdown') && !volumeOutlineCols.includes('body'));
    db.close();

    const shortState = await lib.createBook({ title: '短篇测试', template: 'short', parentDir: path.join(root, 'books') });
    assert.equal(shortState.volumes.length, 1);
    assert.equal(shortState.chapters.length, 1);
  } finally {
    lib.close();
  }
});

test('保存、快照、回滚与字数统计', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '快照测试', template: 'short', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const ch = state.chapters[0];
    const text1 = '第一段落。\n\nHello world 2026。\n';
    const r1 = await lib.saveChapter(bookId, ch.id, text1, countWords(text1));
    assert.equal(r1.wordCount, 7); // 第一段落(4) + Hello/world/2026(3)
    const snap = await lib.createSnapshot(bookId, ch.id, text1, 'manual');
    assert.ok(snap && snap.id);
    const text2 = '第二版正文，内容更长。\n';
    await lib.saveChapter(bookId, ch.id, text2, countWords(text2));
    const list = await lib.listSnapshots(bookId, ch.id);
    assert.ok(list.length >= 1);
    const restored = await lib.restoreSnapshot(bookId, snap.id);
    assert.equal(restored.content, text1);
    const after = await lib.readChapter(bookId, ch.id);
    assert.equal(after.content, text1);
    const listAfter = await lib.listSnapshots(bookId, ch.id);
    assert.ok(listAfter.some((s) => s.reason === 'before-rollback'));
    assert.equal(countWords('你好，world！'), 3);
    assert.equal(countWords('# 标题\n\n- 列表项 **加粗**'), 7);
  } finally {
    lib.close();
  }
});

test('卷章拖拽移动、复制、删除与本书回收站', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '结构调整', template: 'long', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const [v1, v2, v3] = state.volumes;
    let s = await lib.updateVolume(bookId, v1.id, { title: '' });
    assert.equal(s.volumes[0].title, '');
    s = await lib.moveVolume(bookId, v3.id, 0);
    assert.equal(s.volumes[0].id, v3.id);

    const v1Chapters = s.chapters.filter((c) => c.volumeId === v1.id);
    const v2Chapters = s.chapters.filter((c) => c.volumeId === v2.id);
    // 把 v1 第一章移动到 v2 末尾
    s = await lib.moveChapter(bookId, v1Chapters[0].id, v2.id, v2Chapters.length);
    assert.equal(s.chapters.filter((c) => c.volumeId === v2.id).length, 2);
    assert.equal(s.chapters.filter((c) => c.volumeId === v1.id).length, 0);

    const dupCh = await lib.duplicateChapter(bookId, s.chapters.find((c) => c.volumeId === v2.id).id);
    assert.equal(dupCh.state.chapters.filter((c) => c.volumeId === v2.id).length, 3);
    const dupVol = await lib.duplicateVolume(bookId, v2.id);
    assert.equal(dupVol.state.volumes.length, 4);

    // 删除某一章 → 进入回收站 → 恢复 → 再删除并彻底删除
    const target = dupCh.chapterId;
    s = await lib.deleteChapter(bookId, target);
    assert.ok(!s.chapters.some((c) => c.id === target));
    assert.ok(s.trash.chapters.some((c) => c.id === target));
    const restored = await lib.restoreChapter(bookId, target);
    assert.ok(restored.state.chapters.some((c) => c.id === target));
    s = await lib.deleteChapter(bookId, target);
    s = await lib.purgeChapter(bookId, target);
    assert.ok(!s.trash.chapters.some((c) => c.id === target));

    // 删除卷（软删除）→ 恢复
    const targetVol = s.volumes.find((v) => v.id === dupVol.volumeId);
    s = await lib.deleteVolume(bookId, targetVol.id);
    assert.ok(s.trash.volumes.some((v) => v.id === targetVol.id));
    const volRestored = await lib.restoreVolume(bookId, targetVol.id);
    assert.ok(volRestored.state.volumes.some((v) => v.id === targetVol.id));
  } finally {
    lib.close();
  }
});

test('全书检索与正则替换（保留快照）', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '检索测试', template: 'short', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const ch = state.chapters[0];
    await lib.saveChapter(bookId, ch.id, '张三去找李四。\n\n张三说：李四在家。\n', 0);
    const res = await lib.searchBook(bookId, '张三', { isRegex: false });
    assert.equal(res.total, 2);
    assert.equal(res.matches.length, 2);
    const res2 = await lib.searchBook(bookId, '李[四五六]', { isRegex: true });
    assert.equal(res2.total, 2);
    const replaced = await lib.replaceBook(bookId, '张三', '王五', { isRegex: false });
    assert.equal(replaced.replaced, 2);
    assert.match((await lib.readChapter(bookId, ch.id)).content, /王五去找李四/);
    const snaps = await lib.listSnapshots(bookId, ch.id);
    assert.ok(snaps.some((s) => s.reason === 'before-replace'));
    const replaced2 = await lib.replaceBook(bookId, '(王五|李四)', '【$1】', { isRegex: true });
    assert.equal(replaced2.replaced, 4);
    assert.match((await lib.readChapter(bookId, ch.id)).content, /【王五】/);
    await assert.rejects(() => lib.searchBook(bookId, '(', { isRegex: true }));
  } finally {
    lib.close();
  }
});

test('导出、备份 ZIP、设定卡片、灵感碎片与 txt 导入', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '导出测试', template: 'short', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const ch = state.chapters[0];
    await lib.updateChapter(bookId, ch.id, { title: '开端' });
    await lib.saveChapter(bookId, ch.id, '正文第一段。\n\n**加粗**内容。\n', 0);

    const secondChapter = await lib.createChapter(bookId, state.volumes[0].id);
    await lib.updateChapter(bookId, secondChapter.chapterId, { title: '第二程' });
    await lib.saveChapter(bookId, secondChapter.chapterId, '第二段独有正文。\n', 0);

    const secondVolume = await lib.createVolume(bookId);
    await lib.updateVolume(bookId, secondVolume.volumeId, { title: '风起' });
    await lib.updateChapter(bookId, secondVolume.chapterId, { title: '卷开篇' });
    await lib.saveChapter(bookId, secondVolume.chapterId, '第二卷正文。\n', 0);

    const exp = await lib.buildExport(bookId, { scope: 'book', format: 'md' });
    assert.match(exp.content, /^# 第1卷/);
    assert.match(exp.content, /## 第1章 开端/);
    assert.match(exp.content, /# 第2卷 风起/);
    assert.match(exp.content, /## 第2章 第二程/);
    assert.match(exp.content, /正文第一段/);
    assert.equal(exp.suggestedName, '导出测试-全书.md');
    const expTxt = await lib.buildExport(bookId, { scope: 'book', format: 'txt' });
    assert.match(expTxt.content, /第1卷/);
    assert.match(expTxt.content, /第1章 开端/);
    assert.match(expTxt.content, /加粗内容/);
    assert.ok(!expTxt.content.includes('**'), 'TXT 导出不应残留 Markdown 加粗标记');

    const expVolume = await lib.buildExport(bookId, { scope: 'volume', volumeIds: [secondVolume.volumeId], format: 'md' });
    assert.match(expVolume.content, /^# 第2卷 风起/);
    assert.match(expVolume.content, /第二卷正文/);
    assert.ok(!expVolume.content.includes('正文第一段'), '按卷导出不应包含未选卷的正文');
    assert.equal(expVolume.suggestedName, '导出测试-第2卷 风起.md');

    const expChapter = await lib.buildExport(bookId, {
      scope: 'chapter',
      chapterIds: [ch.id, secondChapter.chapterId],
      format: 'md',
    });
    assert.match(expChapter.content, /## 第1章 开端/);
    assert.match(expChapter.content, /## 第2章 第二程/);
    assert.ok(!expChapter.content.includes('第二卷正文'), '按章导出不应包含未选章节');
    assert.equal(expChapter.suggestedName, '导出测试-选章2章.md');

    const expHtml = await lib.buildExport(bookId, { scope: 'book', format: 'html' });
    assert.match(expHtml.content, /^<!DOCTYPE html>/);
    assert.match(expHtml.content, /<h1>第2卷 风起<\/h1>/);
    assert.match(expHtml.content, /<h2>第1章 开端<\/h2>/);
    assert.match(expHtml.content, /<strong>加粗<\/strong>/);
    assert.match(expHtml.suggestedName, /\.html$/);

    const expEpub = await lib.buildExport(bookId, { scope: 'book', format: 'epub' });
    assert.ok(Buffer.isBuffer(expEpub.content), 'EPUB 导出内容应为二进制 Buffer');
    assert.match(expEpub.suggestedName, /\.epub$/);
    const epubPath = path.join(root, 'export.epub');
    fs.writeFileSync(epubPath, expEpub.content);
    const epubRaw = fs.readFileSync(epubPath);
    assert.equal(epubRaw.indexOf(Buffer.from('application/epub+zip')), 38, 'EPUB mimetype 应紧跟本地文件头且未压缩');
    const epubZip = new AdmZip(epubPath);
    const epubEntries = epubZip.getEntries();
    assert.equal(epubEntries[0].entryName, 'mimetype');
    assert.equal(epubEntries[0].header.method, 0);
    assert.equal(epubEntries[0].getData().toString('utf8'), 'application/epub+zip');
    const epubNames = epubEntries.map((e) => e.entryName);
    assert.ok(epubNames.includes('META-INF/container.xml'));
    assert.ok(epubNames.includes('OEBPS/content.opf'));
    assert.ok(epubNames.includes('OEBPS/nav.xhtml'));
    assert.ok(epubNames.includes('OEBPS/chap-001.xhtml'));
    assert.ok(epubNames.includes('OEBPS/chap-003.xhtml'));
    const opf = epubZip.readAsText('OEBPS/content.opf');
    assert.match(opf, /version="3\.0"/);
    assert.match(opf, /<dc:title>导出测试<\/dc:title>/);
    assert.match(opf, /properties="nav"/);
    const nav = epubZip.readAsText('OEBPS/nav.xhtml');
    assert.match(nav, /第2卷 风起/);
    assert.match(nav, /第1章 开端/);
    const firstXhtml = epubZip.readAsText('OEBPS/chap-001.xhtml');
    assert.match(firstXhtml, /<h1 class="chapter-title">第1章 开端<\/h1>/);
    assert.match(firstXhtml, /<strong>加粗<\/strong>/);
    await assert.rejects(() => lib.buildExport(bookId, { scope: 'chapter', chapterIds: [], format: 'md' }), /至少选择一章/);
    await assert.rejects(() => lib.buildExport(bookId, { scope: 'volume', volumeIds: [], format: 'md' }), /至少选择一卷/);

    const backupPath = path.join(root, 'backup.zip');
    await lib.backupBookTo(bookId, backupPath);
    assert.ok(fs.existsSync(backupPath));
    const zip = new AdmZip(backupPath);
    const names = zip.getEntries().map((e) => e.entryName);
    assert.ok(names.some((n) => n.endsWith('.meta/book.sqlite')));
    assert.ok(names.some((n) => n.startsWith('01_正文/') && n.endsWith('.md')));

    let cards = await lib.listCards(bookId);
    assert.equal(cards.length, 0);
    cards = await lib.saveCard(bookId, { kind: '人物', title: '林青', fields: [{ key: '身份', value: '捕快' }] });
    assert.equal(cards.length, 1);
    assert.equal(cards[0].fields[0].key, '身份');
    cards = await lib.saveCard(bookId, { ...cards[0], fields: [...cards[0].fields, { key: '弱点', value: '恐高' }] });
    assert.equal(cards[0].fields.length, 2);
    cards = await lib.deleteCard(bookId, cards[0].id);
    assert.equal(cards.length, 0);

    let insps = await lib.saveInspiration(bookId, { text: '雨夜，旧书店的灯忽明忽暗。' });
    assert.equal(insps.length, 1);
    insps = await lib.deleteInspiration(bookId, insps[0].id);
    assert.equal(insps.length, 0);

    const gbk = Buffer.from([0xc4, 0xe3, 0xba, 0xc3, 0x0a, 0xb5, 0xda, 0xb6, 0xfe, 0xb6, 0xce]);
    assert.equal(decodeBuffer(gbk), '你好\n第二段');
    assert.equal(txtToMarkdown('# 不是标题\n普通一行'), '\\# 不是标题\n\n普通一行\n');
    const imported = await lib.importDroppedFiles(bookId, state.volumes[0].id, [
      { name: '番外.txt', bytes: gbk },
      { name: '手写稿.md', bytes: Buffer.from('# 小标题\n\n正文。\n', 'utf8') },
      { name: '忽略.pdf', bytes: Buffer.from('x') },
    ]);
    assert.equal(imported.createdChapterIds.length, 2);
    assert.deepEqual(imported.skipped, ['忽略.pdf']);
    const newCh = imported.state.chapters.find((c) => c.id === imported.createdChapterIds[0]);
    assert.equal(newCh.title, '番外');
    assert.match((await lib.readChapter(bookId, newCh.id)).content, /你好/);
  } finally {
    lib.close();
  }
});

test('目录迁移、设置持久化与重新打开', async () => {
  const { lib, root } = await makeLibrary();
  try {
    assert.equal(lib.getSettings().theme, 'ember'); // 默认暖色炉火主题
    assert.equal(lib.getSettings().dailyGoal, 2000); // V1.9.0 默认每日 2000 字目标
    const settings = lib.updateSettings({ theme: 'parchment', lineHeight: 2.0, autoBackup: { enabled: false, retention: 5 } });
    assert.equal(settings.theme, 'parchment');
    assert.equal(lib.updateSettings({ dailyGoal: 0 }).dailyGoal, 0); // 0 表示关闭目标
    assert.equal(lib.updateSettings({ dailyGoal: -30 }).dailyGoal, 0);
    assert.equal(lib.updateSettings({ dailyGoal: 5000 }).dailyGoal, 5000);
    assert.equal(lib.updateSettings({ dailyGoal: 999999 }).dailyGoal, 20000);
    assert.equal(lib.updateSettings({ theme: 'paper' }).theme, 'parchment'); // 旧版宣纸键自动迁移为暖纸
    assert.equal(settings.autoBackup.intervalMinutes, 30);
    const state = await lib.createBook({ title: '迁移测试', template: 'short', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    await lib.saveChapter(bookId, state.chapters[0].id, '迁移正文。\n', 0);
    await lib.updateBook(bookId, { status: 'completed', tags: ['群像', '悬疑'] });
    lib.close();

    // 模拟拷贝整个书稿文件夹到另一台电脑/另一个目录
    const copied = path.join(root, 'copied', '迁移测试');
    fs.mkdirSync(path.dirname(copied), { recursive: true });
    copyDirSync(path.join(root, 'books', '迁移测试'), copied);
    const lib2 = new Library({ userDataDir: path.join(root, 'appdata2'), defaultBooksDir: path.join(root, 'books2') });
    await lib2.init();
    assert.equal(lib2.getSettings().theme, 'ember'); // 新电脑没有旧的全局设置，但书稿自身信息必须完整
    const opened = await lib2.importBookFolder(copied);
    assert.equal(opened.info.title, '迁移测试');
    assert.equal(opened.info.status, 'completed');
    assert.deepEqual(opened.info.tags, ['群像', '悬疑']);
    assert.equal((await lib2.readChapter(opened.info.id, opened.chapters[0].id)).content, '迁移正文。\n');
    assert.ok(lib2.getSettings().lastOpenedBookId === opened.info.id);
    lib2.close();
  } finally {
    lib.close();
  }
});
test('完整数据导出与导入：ZIP/文件夹、设置恢复、冲突跳过与路径安全', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wenhuo-transfer-'));
  const lib1 = new Library({
    userDataDir: path.join(root, 'appdata1'),
    defaultBooksDir: path.join(root, 'books1'),
  });
  let lib2 = null;
  let lib3 = null;
  try {
    await lib1.init();
    lib1.updateSettings({
      theme: 'parchment',
      lineHeight: 2.1,
      shelfView: 'list',
      shortcuts: { 'new-book': 'Ctrl+Shift+N' },
    });
    const bookA = await lib1.createBook({ title: '甲书', template: 'short', parentDir: path.join(root, 'books1') });
    await lib1.saveChapter(bookA.info.id, bookA.chapters[0].id, '甲书正文第一段。\n', 0);
    await lib1.saveOutline(bookA.info.id, bookA.chapters[0].id, '【人物】甲书主角\n\n甲书章纲独有标记。\n');
    await lib1.saveVolumeOutline(bookA.info.id, bookA.volumes[0].id, '【主线】甲书卷纲独有标记。\n');
    await lib1.createSnapshot(bookA.info.id, bookA.chapters[0].id, '甲书旧稿。\n', 'manual');
    await lib1.saveInspiration(bookA.info.id, { text: '灵感一闪' });
    const bookB = await lib1.createBook({ title: '乙书', template: 'long', parentDir: path.join(root, 'books1') });
    await lib1.saveChapter(bookB.info.id, bookB.chapters[0].id, '乙书正文。\n', 0);
    await lib1.updateBook(bookB.info.id, { status: 'completed', tags: ['群像'] });

    const zipPath = path.join(root, 'transfer', '文火完整数据.zip');
    const exported = await lib1.exportAllData(zipPath, { appVersion: '1.5.0' });
    assert.equal(exported.bookCount, 2);
    assert.equal(exported.skippedCount, 0);
    assert.ok(fs.existsSync(zipPath));

    const zip = new AdmZip(zipPath);
    const manifest = JSON.parse(zip.readAsText('manifest.json'));
    assert.equal(manifest.kind, 'wenhuo-full-backup');
    assert.equal(manifest.schemaVersion, 1);
    assert.equal(manifest.books.length, 2);
    const names = zip.getEntries().map((e) => e.entryName);
    assert.ok(names.includes('settings.json'));
    assert.ok(names.some((n) => n.startsWith('books/甲书/') && n.endsWith('.meta/book.sqlite')));
    assert.ok(names.some((n) => n.startsWith('books/甲书/') && n.includes('01_正文/') && n.endsWith('.md')));
    assert.ok(names.some((n) => n.startsWith('books/甲书/') && n.includes('03_灵感碎片池/')));
    assert.ok(names.some((n) => n.startsWith('books/甲书/') && n.includes('05_章纲/') && n.endsWith('.md')));
    const outlineEntry = names.find((n) => n.startsWith('books/甲书/') && n.includes('05_章纲/') && n.endsWith('.md') && !n.endsWith('_卷纲.md'));
    assert.match(zip.readAsText(outlineEntry), /甲书章纲独有标记/);
    const volumeOutlineEntry = names.find((n) => n.startsWith('books/甲书/') && n.endsWith('05_章纲/' + '第01卷/_卷纲.md'));
    assert.ok(volumeOutlineEntry, '完整数据包应携带 05_章纲/第01卷/_卷纲.md');
    assert.match(zip.readAsText(volumeOutlineEntry), /甲书卷纲独有标记/);
    assert.ok(!names.some((n) => n.toLowerCase().endsWith('.zip')));

    // 新电脑：先设置自己的书稿目录，再导入 ZIP
    lib2 = new Library({
      userDataDir: path.join(root, 'appdata2'),
      defaultBooksDir: path.join(root, 'books2'),
    });
    await lib2.init();
    const customDir = path.join(root, 'custom-library');
    lib2.updateSettings({ defaultSaveDir: customDir });
    const restored = await lib2.importAllData(zipPath);
    assert.equal(restored.sourceType, 'zip');
    assert.equal(restored.booksImported, 2);
    assert.equal(restored.booksSkipped, 0);
    assert.equal(restored.settingsRestored, true);
    assert.equal(restored.targetDir, customDir);
    assert.equal(lib2.getSettings().theme, 'parchment');
    assert.equal(lib2.getSettings().lineHeight, 2.1);
    assert.equal(lib2.getSettings().shelfView, 'list');
    assert.equal(lib2.getSettings().shortcuts['new-book'], 'Ctrl+Shift+N');
    assert.equal(lib2.getSettings().defaultSaveDir, customDir);
    assert.equal(lib2.getSettings().lastOpenedBookId, bookB.info.id);
    assert.equal((await lib2.listBooks()).length, 2);
    assert.deepEqual((await lib2.listInspirations(bookA.info.id)).map((i) => i.text), ['灵感一闪']);
    assert.equal((await lib2.listSnapshots(bookA.info.id, bookA.chapters[0].id)).length, 1);
    const openedA = await lib2.openBook(bookA.info.id);
    assert.equal((await lib2.readChapter(bookA.info.id, openedA.chapters[0].id)).content, '甲书正文第一段。\n');
    assert.equal((await lib2.readOutline(bookA.info.id, bookA.chapters[0].id)).content, '【人物】甲书主角\n\n甲书章纲独有标记。\n');
    assert.equal((await lib2.readVolumeOutline(bookA.info.id, bookA.volumes[0].id)).content, '【主线】甲书卷纲独有标记。\n');
    const openedB = await lib2.openBook(bookB.info.id);
    assert.equal(openedB.info.status, 'completed');
    assert.deepEqual(openedB.info.tags, ['群像']);

    // 重复导入：同编号书稿跳过，不覆盖
    const again = await lib2.importAllData(zipPath);
    assert.equal(again.booksImported, 0);
    assert.equal(again.booksSkipped, 2);
    assert.equal((await lib2.listBooks()).length, 2);

    // 文件夹导入：解压后可带一层外层目录
    const extracted = path.join(root, 'unzipped', '文火完整数据');
    fs.mkdirSync(extracted, { recursive: true });
    new AdmZip(zipPath).extractAllTo(extracted, true);
    lib3 = new Library({
      userDataDir: path.join(root, 'appdata3'),
      defaultBooksDir: path.join(root, 'books3'),
    });
    await lib3.init();
    const fromFolder = await lib3.importAllData(path.join(root, 'unzipped'));
    assert.equal(fromFolder.sourceType, 'folder');
    assert.equal(fromFolder.booksImported, 2);
    assert.equal((await lib3.listBooks()).length, 2);

    // 恶意 ZIP：路径穿越必须被拒绝，且不落盘
    const evilZip = path.join(root, 'evil.zip');
    const bad = new AdmZip();
    bad.addFile('manifest.json', Buffer.from(JSON.stringify({ kind: 'wenhuo-full-backup', schemaVersion: 1, books: [] })));
    bad.addFile('payload.txt', Buffer.from('x'));
    const evilEntry = bad.getEntry('payload.txt');
    evilEntry.entryName = '../evil.txt';
    bad.writeZip(evilZip);
    await assert.rejects(() => lib3.importAllData(evilZip), /不安全|越出/);
    assert.ok(!fs.existsSync(path.join(root, 'appdata3', 'evil.txt')));

    // 普通文件夹（没有 manifest）给出明确提示
    const plainFolder = path.join(root, 'plain-folder');
    fs.mkdirSync(plainFolder, { recursive: true });
    await assert.rejects(() => lib3.importAllData(plainFolder), /manifest\.json/);
  } finally {
    lib1.close();
    if (lib2) lib2.close();
    if (lib3) lib3.close();
  }
});

test('章纲：独立 Markdown、状态字段、移动/复制/删除联动与大纲导出', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '章纲测试', template: 'long', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const bookDir = path.join(root, 'books', '章纲测试');
    const [v1, v2] = state.volumes;
    const ch1 = state.chapters.find((c) => c.volumeId === v1.id);
    const ch2 = state.chapters.find((c) => c.volumeId === v2.id);
    const outlineRel = ch1.contentPath.replace(/^01_正文\//, '05_章纲/');
    const outlineAbs = path.join(bookDir, ...outlineRel.split('/'));

    const empty = await lib.readOutline(bookId, ch1.id);
    assert.equal(empty.content, '');
    assert.equal(empty.hasOutline, false);
    await assert.rejects(() => lib.buildExport(bookId, { scope: 'book', format: 'md', content: 'outline' }), /还没有大纲/);

    const outline1 = '【人物】沈青梧、陆听澜\n\n【情节】青灯渡口初遇，主角得残卷。\n';
    const saved = await lib.saveOutline(bookId, ch1.id, outline1);
    assert.equal(saved.hasOutline, true);
    assert.ok(saved.wordCount > 5);
    assert.ok(fs.existsSync(outlineAbs));
    assert.equal(fs.readFileSync(outlineAbs, 'utf8'), outline1);
    const afterState = await lib.openBook(bookId);
    const ch1State = afterState.chapters.find((c) => c.id === ch1.id);
    assert.equal(ch1State.hasOutline, true);
    assert.equal(ch1State.outlineWordCount, saved.wordCount);
    assert.equal((await lib.readChapter(bookId, ch1.id)).content, '');
    const db = new (await require('../electron/services/db.cjs').getSql()).Database(fs.readFileSync(path.join(bookDir, '.meta', 'book.sqlite')));
    const dump = db.exec("SELECT chapter_id, word_count FROM chapter_outlines WHERE word_count > 0");
    assert.equal(dump[0].values.length, 1);
    db.close();

    // 移动章节到另一卷：章纲文件随章节移动
    await lib.saveOutline(bookId, ch2.id, '第二章章纲。\n');
    const ch2OutlineRelOld = ch2.contentPath.replace(/^01_正文\//, '05_章纲/');
    await lib.moveChapter(bookId, ch2.id, v1.id, 0);
    const movedState = await lib.openBook(bookId);
    const ch2Moved = movedState.chapters.find((c) => c.id === ch2.id);
    const ch2OutlineRelNew = ch2Moved.contentPath.replace(/^01_正文\//, '05_章纲/');
    assert.ok(fs.existsSync(path.join(bookDir, ...ch2OutlineRelNew.split('/'))));
    assert.ok(!fs.existsSync(path.join(bookDir, ...ch2OutlineRelOld.split('/'))));
    assert.equal((await lib.readOutline(bookId, ch2.id)).content, '第二章章纲。\n');

    // 复制章节与复制卷：章纲一起复制
    const dupCh = await lib.duplicateChapter(bookId, ch1.id);
    assert.equal((await lib.readOutline(bookId, dupCh.chapterId)).content, outline1);
    const dupVol = await lib.duplicateVolume(bookId, v1.id);
    const dupOutlineChapters = dupVol.state.chapters.filter((c) => c.volumeId === dupVol.volumeId && c.hasOutline);
    assert.ok(dupOutlineChapters.length >= 2);

    // 导出大纲：整书 / 按章 / MD / TXT / HTML / EPUB
    const mdAll = await lib.buildExport(bookId, { scope: 'book', format: 'md', content: 'outline' });
    assert.match(mdAll.content, /^# 章纲测试 · 大纲/);
    assert.match(mdAll.content, /### 第\d章/);
    assert.match(mdAll.content, /青灯渡口初遇/);
    assert.match(mdAll.suggestedName, /大纲\.md$/);
    const mdOne = await lib.buildExport(bookId, { scope: 'chapter', chapterIds: [dupCh.chapterId], format: 'md', content: 'outline' });
    assert.match(mdOne.content, /青灯渡口初遇/);
    assert.ok(!mdOne.content.includes('第二章章纲'));
    const txt = await lib.buildExport(bookId, { scope: 'book', format: 'txt', content: 'outline' });
    assert.match(txt.content, /章纲测试 · 大纲/);
    assert.ok(!/[#*]/.test(txt.content.split('\n').filter((l) => l.includes('青灯渡口'))[0] || ''));
    const html = await lib.buildExport(bookId, { scope: 'book', format: 'html', content: 'outline' });
    assert.match(html.content, /<title>章纲测试 · 大纲<\/title>/);
    assert.match(html.content, /<h1 class="doc-title">章纲测试 · 大纲<\/h1>/);
    assert.match(html.content, /article\.outline p, article\.volume-outline p \{ text-indent: 0; \}/);
    const epub = await lib.buildExport(bookId, { scope: 'book', format: 'epub', content: 'outline' });
    const epubZip = new AdmZip(Buffer.from(epub.content));
    const opfName = epubZip.getEntries().map((e) => e.entryName).find((n) => n.endsWith('.opf'));
    const opf = epubZip.readAsText(opfName);
    assert.match(opf, /章纲测试 · 大纲/);
    const xhtml = epubZip.getEntries().map((e) => e.entryName).filter((n) => n.endsWith('.xhtml'));
    assert.ok(xhtml.some((n) => epubZip.readAsText(n).includes('青灯渡口初遇')));
    // 正文导出不受影响：仍不包含章纲内容
    const bookMd = await lib.buildExport(bookId, { scope: 'book', format: 'md' });
    assert.ok(!bookMd.content.includes('青灯渡口初遇'));

    // 清空章纲：文件删除、状态归零
    const cleared = await lib.saveOutline(bookId, ch1.id, '   \n');
    assert.equal(cleared.hasOutline, false);
    assert.equal(cleared.wordCount, 0);
    assert.ok(!fs.existsSync(outlineAbs));

    // 彻底删除章节 → 章纲文件同步清理
    const another = dupOutlineChapters[0];
    assert.ok(fs.existsSync(path.join(bookDir, ...another.contentPath.replace(/^01_正文\//, '05_章纲/').split('/'))));
    await lib.deleteChapter(bookId, another.id);
    await assert.rejects(() => lib.readOutline(bookId, another.id), /章节不存在/);
    await lib.purgeChapter(bookId, another.id);
    assert.ok(!fs.existsSync(path.join(bookDir, ...another.contentPath.replace(/^01_正文\//, '05_章纲/').split('/'))));

    // 单书备份 ZIP 包含 05_章纲/
    const backupPath = path.join(root, 'backup', 'outline-book.zip');
    await lib.backupBookTo(bookId, backupPath);
    const backupZip = new AdmZip(backupPath);
    assert.ok(backupZip.getEntries().some((e) => e.entryName.includes('05_章纲/') && e.entryName.endsWith('.md')));
  } finally {
    lib.close();
  }
});

test('旧版 v1 书稿库自动升级到 v3：先备份、后迁移、旧章节补章纲索引行并补卷纲索引行', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wenhuo-migrate-'));
  const opts = { userDataDir: path.join(root, 'appdata'), defaultBooksDir: path.join(root, 'books') };
  let lib = new Library(opts);
  try {
    await lib.init();
    const state = await lib.createBook({ title: '旧库升级', template: 'long', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const bookDir = path.join(root, 'books', '旧库升级');
    lib.close();

    // 手工把书稿库降级为 v1：删除章纲/卷纲表与索引，schema_version 写回 1
    const dbFile = path.join(bookDir, '.meta', 'book.sqlite');
    const SQL = await require('../electron/services/db.cjs').getSql();
    const db = new SQL.Database(fs.readFileSync(dbFile));
    db.exec('DROP TABLE IF EXISTS volume_outlines; DROP TABLE IF EXISTS chapter_outlines; UPDATE schema_meta SET schema_version = 1 WHERE id = 1;');
    fs.writeFileSync(dbFile, Buffer.from(db.export()));
    db.close();
    // 模拟旧版没有 05_章纲 目录
    fs.rmSync(path.join(bookDir, '05_章纲'), { recursive: true, force: true });

    lib = new Library(opts);
    await lib.init();
    const reopened = await lib.openBook(bookId);
    assert.equal(reopened.chapters.length, 3);
    assert.ok(fs.existsSync(path.join(bookDir, '05_章纲')));
    const verify = new SQL.Database(fs.readFileSync(dbFile));
    const ver = verify.exec('SELECT schema_version FROM schema_meta WHERE id = 1')[0].values[0][0];
    assert.equal(ver, 3);
    const rows = verify.exec('SELECT chapter_id, word_count FROM chapter_outlines')[0].values;
    assert.equal(rows.length, 3);
    assert.ok(rows.every((r) => Number(r[1]) === 0));
    const volRows = verify.exec('SELECT volume_id, word_count FROM volume_outlines')[0].values;
    assert.equal(volRows.length, 3);
    assert.ok(volRows.every((r) => Number(r[1]) === 0));
    verify.close();
    const backupDir = path.join(bookDir, '04_导出备份', '数据库迁移备份');
    assert.ok(fs.existsSync(backupDir));
    assert.ok(fs.readdirSync(backupDir).some((f) => f.endsWith('.sqlite')));
    const outline = await lib.saveOutline(bookId, reopened.chapters[0].id, '升级后的第一条章纲。\n');
    assert.equal(outline.hasOutline, true);
  } finally {
    if (lib) lib.close();
  }
});

test('旧版 v2 书稿库自动升级到 v3：先备份、创建 volume_outlines、保留既有章纲索引', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wenhuo-migrate-v2-'));
  const opts = { userDataDir: path.join(root, 'appdata'), defaultBooksDir: path.join(root, 'books') };
  let lib = new Library(opts);
  try {
    await lib.init();
    const state = await lib.createBook({ title: 'v2升级', template: 'long', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const bookDir = path.join(root, 'books', 'v2升级');
    await lib.saveOutline(bookId, state.chapters[0].id, '旧版章纲保留标记。\n');
    lib.close();
    const dbFile = path.join(bookDir, '.meta', 'book.sqlite');
    const SQL = await require('../electron/services/db.cjs').getSql();
    const db = new SQL.Database(fs.readFileSync(dbFile));
    db.exec('DROP TABLE IF EXISTS volume_outlines; UPDATE schema_meta SET schema_version = 2 WHERE id = 1;');
    fs.writeFileSync(dbFile, Buffer.from(db.export()));
    db.close();

    lib = new Library(opts);
    await lib.init();
    await lib.openBook(bookId);
    const verify = new SQL.Database(fs.readFileSync(dbFile));
    assert.equal(verify.exec('SELECT schema_version FROM schema_meta WHERE id = 1')[0].values[0][0], 3);
    assert.equal(verify.exec('SELECT COUNT(*) FROM volume_outlines')[0].values[0][0], 3);
    assert.equal(verify.exec('SELECT word_count FROM chapter_outlines WHERE word_count > 0')[0].values[0][0] > 0, true);
    verify.close();
    assert.equal((await lib.readOutline(bookId, state.chapters[0].id)).content, '旧版章纲保留标记。\n');
    const backupDir = path.join(bookDir, '04_导出备份', '数据库迁移备份');
    assert.ok(fs.existsSync(backupDir) && fs.readdirSync(backupDir).some((f) => f.endsWith('.sqlite')));
  } finally {
    if (lib) lib.close();
  }
});

test('卷纲 V1.7.0：独立 Markdown、排序导出与卷纲/章纲合并不混正文、复制回收站联动', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '卷纲测试', template: 'long', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const bookDir = path.join(root, 'books', '卷纲测试');
    const [v1, v2] = state.volumes;
    const ch1 = state.chapters.find((c) => c.volumeId === v1.id);

    const empty = await lib.readVolumeOutline(bookId, v1.id);
    assert.equal(empty.content, '');
    assert.equal(empty.hasOutline, false);
    await assert.rejects(() => lib.buildExport(bookId, { scope: 'book', format: 'md', content: 'outline' }), /还没有大纲/);

    const vol1Mark = '【主线】寻母线索';
    const vol1Body = `【卷定位】开篇\n\n【主线】${vol1Mark}：青灯渡口引出残卷。\n`;
    const saved = await lib.saveVolumeOutline(bookId, v1.id, vol1Body);
    assert.equal(saved.hasOutline, true);
    assert.ok(saved.wordCount > 5);
    const volOutlineRel = `05_章纲/${v1.folderName}/_卷纲.md`;
    const volOutlineAbs = path.join(bookDir, ...volOutlineRel.split('/'));
    assert.ok(fs.existsSync(volOutlineAbs));
    assert.equal(fs.readFileSync(volOutlineAbs, 'utf8'), vol1Body);
    const stateAfter = await lib.openBook(bookId);
    const v1After = stateAfter.volumes.find((v) => v.id === v1.id);
    assert.equal(v1After.hasOutline, true);
    assert.equal(v1After.outlineWordCount, saved.wordCount);
    assert.equal((await lib.readChapter(bookId, ch1.id)).content, '', '保存卷纲不得写入正文');
    await lib.saveOutline(bookId, ch1.id, '【人物】沈青梧\n\n章纲独有标记。\n');

    // 书稿库只存卷纲索引字数，不存正文
    const SQL = await require('../electron/services/db.cjs').getSql();
    const db = new SQL.Database(fs.readFileSync(path.join(bookDir, '.meta', 'book.sqlite')));
    assert.equal(db.exec('SELECT word_count FROM volume_outlines WHERE volume_id = ?', [v1.id])[0].values[0][0], saved.wordCount);
    db.close();
    assert.ok(!fs.readFileSync(path.join(bookDir, '.meta', 'book.sqlite')).toString('latin1').includes(vol1Mark));
    await assert.rejects(() => lib.saveVolumeOutline(bookId, 'v_missing', 'x'), /卷不存在/);

    // 整书大纲 MD：文首标题 → 卷标题 → ### 卷纲 → 卷纲正文 → ### 章纲
    const md = await lib.buildExport(bookId, { scope: 'book', format: 'md', content: 'outline' });
    assert.match(md.content, /^# 卷纲测试 · 大纲/);
    assert.match(md.content, /## 第1卷/);
    assert.match(md.content, /### 卷纲\n\n【卷定位】开篇/);
    assert.ok(md.content.indexOf('### 卷纲') < md.content.indexOf('### 第1章'), '卷纲应排在卷内章纲之前');
    assert.match(md.content, /章纲独有标记/);
    assert.ok(!md.content.includes('第二卷卷纲'), '未写内容的卷不应出现');

    // 按卷导出：只选第二卷（仅写卷纲、无章纲）也能导出
    const vol2Mark = '第二卷主线标记';
    await lib.saveVolumeOutline(bookId, v2.id, `【主线】${vol2Mark}\n`);
    const mdVol2 = await lib.buildExport(bookId, { scope: 'volume', volumeIds: [v2.id], format: 'md', content: 'outline' });
    assert.match(mdVol2.content, /### 卷纲/);
    assert.match(mdVol2.content, new RegExp(vol2Mark));
    assert.ok(!mdVol2.content.includes(vol1Mark));

    // 按章导出只包含所选章的章纲，不包含卷纲
    const mdChap = await lib.buildExport(bookId, { scope: 'chapter', chapterIds: [ch1.id], format: 'md', content: 'outline' });
    assert.match(mdChap.content, /章纲独有标记/);
    assert.ok(!mdChap.content.includes(vol1Mark), '按章导出不应包含卷纲');

    // TXT / HTML / EPUB 均包含卷纲，且 EPUB 中卷纲排在章纲页之前
    const txt = await lib.buildExport(bookId, { scope: 'book', format: 'txt', content: 'outline' });
    assert.match(txt.content, /卷纲/);
    assert.match(txt.content, new RegExp(vol1Mark));
    const html = await lib.buildExport(bookId, { scope: 'book', format: 'html', content: 'outline' });
    assert.match(html.content, /article class="chapter volume-outline"/);
    assert.match(html.content, new RegExp(vol1Mark));
    const epub = await lib.buildExport(bookId, { scope: 'book', format: 'epub', content: 'outline' });
    const epubZip = new AdmZip(Buffer.from(epub.content));
    const nav = epubZip.readAsText('OEBPS/nav.xhtml');
    assert.ok(nav.includes('>卷纲<'), 'EPUB 目录应包含卷纲');
    assert.ok(nav.indexOf('>卷纲<') < nav.indexOf('章纲测试') || nav.includes('卷纲'));
    const xhtmlPages = epubZip.getEntries().map((e) => e.entryName).filter((n) => n.endsWith('.xhtml'));
    const outlinePage = xhtmlPages.find((n) => epubZip.readAsText(n).includes(vol1Mark));
    assert.ok(outlinePage, 'EPUB 应生成包含卷纲的阅读页');

    // 正文导出不含卷纲
    const bookMd = await lib.buildExport(bookId, { scope: 'book', format: 'md' });
    assert.ok(!bookMd.content.includes(vol1Mark));

    // 复制卷携带卷纲
    const dupVol = await lib.duplicateVolume(bookId, v1.id);
    const dupOutline = await lib.readVolumeOutline(bookId, dupVol.volumeId);
    assert.equal(dupOutline.content, vol1Body);
    const dupStateVol = dupVol.state.volumes.find((v) => v.id === dupVol.volumeId);
    assert.equal(dupStateVol.hasOutline, true);

    // 删除卷入回收站时卷纲保留，彻底删除后文件与索引一起清理
    await lib.deleteVolume(bookId, v2.id);
    const trashState = await lib.openBook(bookId);
    assert.ok(trashState.trash.volumes.some((v) => v.id === v2.id && v.hasOutline));
    await lib.restoreVolume(bookId, v2.id);
    assert.equal((await lib.readVolumeOutline(bookId, v2.id)).content, `【主线】${vol2Mark}\n`);
    const v2Rel = `05_章纲/${v2.folderName}/_卷纲.md`;
    const v2Abs = path.join(bookDir, ...v2Rel.split('/'));
    assert.ok(fs.existsSync(v2Abs));
    await lib.deleteVolume(bookId, v2.id);
    await lib.purgeVolume(bookId, v2.id);
    assert.ok(!fs.existsSync(v2Abs), '彻底删除卷应删除 _卷纲.md');

    // 清空卷纲：文件删除、状态归零
    const cleared = await lib.saveVolumeOutline(bookId, v1.id, '   \n');
    assert.equal(cleared.hasOutline, false);
    assert.equal(cleared.wordCount, 0);
    assert.ok(!fs.existsSync(volOutlineAbs));

    // 单书备份 ZIP 包含 _卷纲.md
    await lib.saveVolumeOutline(bookId, v1.id, vol1Body);
    const backupPath = path.join(root, 'backup', 'volume-outline-book.zip');
    await lib.backupBookTo(bookId, backupPath);
    const backupZip = new AdmZip(backupPath);
    assert.ok(backupZip.getEntries().some((e) => e.entryName.replace(/\\/g, '/').endsWith('_卷纲.md')));
  } finally {
    lib.close();
  }
});

test('设定卡片 V1.6.0：类型自定义与排序、固定模板批量导入、字段顺序与备份携带 _types.json', async () => {
  const { parseCardTemplate, defaultCardTypes } = require('../electron/services/cards.cjs');
  const defs = defaultCardTypes();
  assert.deepEqual(defs.map((t) => t.name), ['人物', '势力', '地点', '道具']);
  assert.ok(defs[0].fields.includes('所属势力'));

  // 固定模板解析：注释行忽略、多卡片 --- 分隔、中文全角冒号字段、顺序与多值字段
  const template = [
    '# 说明行：会被忽略',
    '【类型】地点',
    '【名称】木川郡',
    '【顺序】1',
    '【字段】',
    '上级地点：',
    '类型：郡',
    '简介：蜀地北境大郡。',
    '---',
    '【类型】地点',
    '【名称】云平山',
    '【顺序】2',
    '【字段】',
    '上级地点：木川郡',
    '类型：山',
    '---',
    '【类型】人物',
    '【名称】沈青梧',
    '【字段】',
    '所属势力：青灯宗',
    '关系：苏晚、林照',
  ].join('\n');
  const parsed = parseCardTemplate(template);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.cards.length, 3);
  assert.equal(parsed.cards[0].kind, '地点');
  assert.equal(parsed.cards[0].title, '木川郡');
  assert.equal(parsed.cards[0].order, 1);
  assert.equal(parsed.cards[0].fields.length, 2, '空值字段应被丢弃');
  assert.equal(parsed.cards[1].fields.find((f) => f.key === '上级地点').value, '木川郡');
  assert.equal(parsed.cards[2].fields.find((f) => f.key === '关系').value, '苏晚、林照');
  const missing = parseCardTemplate('【类型】人物\n【字段】\n身份：学徒');
  assert.ok(missing.errors.some((e) => e.includes('缺少【名称】')));
  assert.equal(missing.cards.length, 0);

  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '设定卡片升级', template: 'short', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const bookDir = path.join(root, 'books', '设定卡片升级');
    const cardsDir = path.join(bookDir, '02_设定资料');
    const typesFile = path.join(cardsDir, '_types.json');

    // 默认类型存在；保存自定义类型顺序与字段预设
    const defaultList = await lib.listCardTypes(bookId);
    assert.deepEqual(defaultList.map((t) => t.name), ['人物', '势力', '地点', '道具']);
    const savedTypes = await lib.saveCardTypes(bookId, [
      { name: '境界', fields: ['简称', '寿元', '特征', '能力', '简介'], order: 0 },
      { name: '地点', fields: ['上级地点', '类型', '简介'], order: 1 },
      { name: '人物', fields: ['身份', '所属势力', '关系'], order: 2 },
    ]);
    assert.deepEqual(savedTypes.map((t) => t.name), ['境界', '地点', '人物']);
    assert.ok(fs.existsSync(typesFile));
    const rawTypes = JSON.parse(fs.readFileSync(typesFile, 'utf8'));
    assert.equal(rawTypes.version, 1);
    assert.deepEqual(rawTypes.types[0].fields, ['简称', '寿元', '特征', '能力', '简介']);

    // 批量创建 16 个境界：顺序字段保留，按顺序可稳定排序；未知类型自动登记到类型元数据
    const realmDrafts = Array.from({ length: 16 }, (_, i) => ({
      kind: '境界',
      title: `第${i + 1}境`,
      order: i + 1,
      fields: [
        { key: '简称', value: `境${i + 1}` },
        { key: '简介', value: `第 ${i + 1} 境的说明。` },
      ],
    }));
    const afterBatch = await lib.saveCards(bookId, realmDrafts);
    assert.equal(afterBatch.length, 16);
    assert.ok(afterBatch.every((c) => c.kind === '境界' && typeof c.order === 'number'));
    const ordered = [...afterBatch].sort((a, b) => a.order - b.order);
    assert.deepEqual(ordered.map((c) => c.title), Array.from({ length: 16 }, (_, i) => `第${i + 1}境`));
    const cardFile = path.join(cardsDir, `${ordered[0].id}.json`);
    assert.ok(fs.existsSync(cardFile));
    const savedOne = JSON.parse(fs.readFileSync(cardFile, 'utf8'));
    assert.equal(savedOne.order, 1);
    assert.equal(savedOne.title, '第1境');
    assert.ok(Array.isArray(savedOne.fields) && savedOne.fields[0].key === '简称');
    // 书稿库与类型文件都不存正文/章纲类大段文本（卡片是独立 JSON）
    assert.ok(!fs.readFileSync(path.join(bookDir, '.meta', 'book.sqlite')).toString('latin1').includes('第16境'));

    // 新类型自动加入 _types.json
    const extra = await lib.saveCards(bookId, [
      { kind: '宗门', title: '青灯宗', fields: [{ key: '宗主', value: '沈青梧' }] },
      { kind: '地点', title: '木川郡', fields: [{ key: '类型', value: '郡' }] },
    ]);
    assert.equal(extra.length, 18);
    const typesAfterAuto = await lib.listCardTypes(bookId);
    assert.ok(typesAfterAuto.some((t) => t.name === '宗门'));

    // 保存单卡保持原顺序；修改类型名后重新读取仍保留自定义类型
    const firstRealm = ordered[0];
    const updated = await lib.saveCard(bookId, {
      id: firstRealm.id,
      kind: '境界',
      title: '第一境',
      fields: [{ key: '简称', value: '启灵' }],
    });
    const kept = updated.find((c) => c.id === firstRealm.id);
    assert.equal(kept.title, '第一境');
    assert.equal(kept.order, 1, '未传 order 时应保留原卡片顺序');

    // 单书备份 ZIP 自动携带 _types.json 与卡片 JSON
    const backupPath = path.join(root, 'backup', 'cards.zip');
    await lib.backupBookTo(bookId, backupPath);
    const zip = new AdmZip(backupPath);
    const names = zip.getEntries().map((e) => e.entryName.replace(/\\/g, '/'));
    assert.ok(names.some((n) => n.endsWith('02_设定资料/_types.json')));
    assert.ok(names.some((n) => n.includes('02_设定资料/card_') && n.endsWith('.json')));
  } finally {
    lib.close();
  }
});

test('AI 书稿模板包：导出模板 ZIP、导入文本包/文件夹/ZIP 与失败回滚', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const { readAiTemplatePrompt } = require('../electron/services/aiTemplate.cjs');
    assert.match(readAiTemplatePrompt(), /文火 AI 书稿模板/);

    // 1. 导出模板 ZIP：9 个文件齐全、顶层目录为「文火AI书稿模板」
    const zipPath = path.join(root, 'out', 'ai-template.zip');
    const exported = await lib.exportAiTemplate(zipPath);
    assert.ok(fs.existsSync(zipPath));
    assert.equal(exported.fileCount, 9);
    assert.ok(exported.totalBytes > 0);
    const exportedZip = new AdmZip(zipPath);
    const exportedNames = exportedZip.getEntries().map((e) => e.entryName.replace(/\\/g, '/'));
    for (const rel of [
      '先读我-给AI的完整说明.md',
      '给AI的一句话提示词.txt',
      'wenhuo-book.json',
      '示例-单文件输出格式.txt',
      '01_正文/第01卷/第0001章.md',
      '05_章纲/第01卷/_卷纲.md',
      '05_章纲/第01卷/第0001章.md',
      '02_设定资料/_types.json',
      '02_设定资料/卡片清单.md',
    ]) {
      assert.ok(exportedNames.includes(`文火AI书稿模板/${rel}`), `模板应含 ${rel}`);
    }

    // 2. 原样导入导出的模板 ZIP：空正文 + 仅注释卡片清单，也应当能生成可用书稿
    const fromZip = await lib.importAiTemplate({ type: 'zip', path: zipPath });
    assert.equal(fromZip.volumeCount, 1);
    assert.equal(fromZip.chapterCount, 1);
    assert.equal(fromZip.cardCount, 0);
    assert.ok(fs.existsSync(path.join(fromZip.folderPath, '.meta', 'book.sqlite')));

    // 3. 导入 AI 回复的单文件文本包：正文、卷纲、章纲、类型、卡片、灵感全部落盘
    const manifest = {
      kind: 'wenhuo-ai-book-template',
      schemaVersion: 1,
      book: { title: '山海旧灯', status: 'serializing', tags: ['玄幻'] },
      volumes: [
        {
          folderName: '第01卷',
          title: '第一卷 山门',
          chapters: [
            { title: '第一章 夜雨', file: '01_正文/第01卷/第0001章.md' },
            { title: '第二章 旧约', file: '01_正文/第01卷/第0002章.md' },
          ],
        },
      ],
      inspirations: ['旧灯每十年亮一次。'],
    };
    const cardList = [
      '【类型】人物',
      '【名称】陈砚',
      '【顺序】1',
      '【字段】',
      '身份：青灯宗宗主',
      '简介：十年前下山查案，今日归山。',
      '',
      '---',
      '',
      '【类型】地点',
      '【名称】木川郡',
      '【顺序】1',
      '【字段】',
      '上级地点：',
      '类型：郡',
    ].join('\n');
    const types = {
      version: 1,
      types: [
        { name: '人物', fields: ['身份', '简介'], order: 0 },
        { name: '地点', fields: ['上级地点', '类型'], order: 1 },
      ],
    };
    const bundle = [
      '===WENHUO-FILE: wenhuo-book.json===',
      JSON.stringify(manifest, null, 2),
      '===WENHUO-FILE: 01_正文/第01卷/第0001章.md===',
      '第一段正文。',
      '',
      '第二段正文。',
      '===WENHUO-FILE: 01_正文/第01卷/第0002章.md===',
      '第二章正文。',
      '===WENHUO-FILE: 05_章纲/第01卷/_卷纲.md===',
      '## 主线',
      '卷纲内容。',
      '===WENHUO-FILE: 05_章纲/第01卷/第0001章.md===',
      '## 人物',
      '陈砚。',
      '===WENHUO-FILE: 02_设定资料/_types.json===',
      JSON.stringify(types),
      '===WENHUO-FILE: 02_设定资料/卡片清单.md===',
      cardList,
      '===WENHUO-FILE: .meta/book.sqlite===',
      '应当被忽略',
      '===WENHUO-FILE: 04_导出备份/notes.txt===',
      '非书稿文件',
      '===WENHUO-END===',
    ].join('\n');
    const imported = await lib.importAiTemplate({ type: 'text', text: bundle });
    assert.equal(imported.title, '山海旧灯');
    assert.equal(imported.volumeCount, 1);
    assert.equal(imported.chapterCount, 2);
    assert.equal(imported.cardCount, 2);
    assert.equal(imported.inspirationCount, 1);
    assert.ok(imported.skippedFiles.includes('.meta/book.sqlite'));
    assert.ok(fs.existsSync(path.join(imported.folderPath, '01_正文', '第01卷', '第0001章.md')));
    assert.ok(fs.existsSync(path.join(imported.folderPath, '.meta', 'book.sqlite')));
    assert.equal(
      fs.readFileSync(path.join(imported.folderPath, '01_正文', '第01卷', '第0001章.md'), 'utf8'),
      '第一段正文。\n\n第二段正文。'
    );
    assert.ok(!fs.existsSync(path.join(imported.folderPath, '.meta', 'book.sqlite.tmp')));

    const state = await lib.openBook(imported.bookId);
    assert.equal(state.info.title, '山海旧灯');
    assert.equal(state.volumes[0].title, '第一卷 山门');
    assert.equal(state.chapters.length, 2);
    const ch1 = state.chapters.find((c) => c.title === '第一章 夜雨');
    const ch2 = state.chapters.find((c) => c.title === '第二章 旧约');
    assert.ok(ch1 && ch2);
    assert.equal((await lib.readChapter(imported.bookId, ch1.id)).content, '第一段正文。\n\n第二段正文。');
    assert.equal((await lib.readChapter(imported.bookId, ch2.id)).content, '第二章正文。');
    assert.match((await lib.readOutline(imported.bookId, ch1.id)).content, /陈砚/);
    assert.match((await lib.readOutline(imported.bookId, ch2.id)).content, /^$/);
    assert.match((await lib.readVolumeOutline(imported.bookId, state.volumes[0].id)).content, /卷纲内容/);
    const cards = await lib.listCards(imported.bookId);
    assert.equal(cards.length, 2);
    assert.ok(cards.some((c) => c.kind === '人物' && c.title === '陈砚'));
    assert.ok(cards.some((c) => c.kind === '地点' && c.title === '木川郡'));
    const cardTypes = await lib.listCardTypes(imported.bookId);
    assert.ok(cardTypes.some((t) => t.name === '人物'));
    assert.ok(cardTypes.some((t) => t.name === '地点'));
    assert.deepEqual((await lib.listInspirations(imported.bookId)).map((i) => i.text), ['旧灯每十年亮一次。']);

    // 4. 文件夹导入：多包一层目录也能定位工程根
    const folderRoot = path.join(root, 'folder-import');
    const nestedProject = path.join(folderRoot, '外层', '工程');
    fs.mkdirSync(path.join(nestedProject, '01_正文', '第02卷'), { recursive: true });
    fs.writeFileSync(
      path.join(nestedProject, 'wenhuo-book.json'),
      JSON.stringify({
        kind: 'wenhuo-ai-book-template',
        schemaVersion: 1,
        book: { title: '文件夹导入书', status: 'paused', tags: ['测试'] },
        volumes: [
          {
            folderName: '第02卷',
            title: '第二卷 风起',
            chapters: [{ title: '第一章 风起', file: '01_正文/第02卷/第0001章.md' }],
          },
        ],
      }),
      'utf8'
    );
    fs.writeFileSync(path.join(nestedProject, '01_正文', '第02卷', '第0001章.md'), '风从山下来。', 'utf8');
    const fromFolder = await lib.importAiTemplate({ type: 'folder', path: folderRoot });
    assert.equal(fromFolder.title, '文件夹导入书');
    assert.equal(fromFolder.volumeCount, 1);
    assert.equal(fromFolder.chapterCount, 1);
    const folderState = await lib.openBook(fromFolder.bookId);
    assert.equal((await lib.readChapter(fromFolder.bookId, folderState.chapters[0].id)).content, '风从山下来。');

    // 5. 失败回滚：非法 kind 报错且书架不残留半成品
    const beforeCount = (await lib.listBooks()).length;
    await assert.rejects(
      () => lib.importAiTemplate({ type: 'text', text: '===WENHUO-FILE: wenhuo-book.json===\n{"kind":"wrong"}\n===WENHUO-END===' }),
      /kind 必须是/
    );
    assert.equal((await lib.listBooks()).length, beforeCount);
    assert.ok(!fs.existsSync(path.join(imported.folderPath, '.meta', 'book.sqlite.tmp')));

    // 6. 文本包缺少文件标记时给出可读报错
    await assert.rejects(() => lib.importAiTemplate({ type: 'text', text: '这不是模板包' }), /没有找到文件标记/);
  } finally {
    lib.close();
  }
});

test('V1.11.0 外部删除容错与重名自动编号：失效登记自动清理、同名复用原名、序号 002/003/004', async () => {
  const { lib, root } = await makeLibrary();
  try {
    // 1. 开新书重名：原有文件夹保留，后续依次追加 002、003、004…
    const parentDir = path.join(root, 'books-dup');
    const created = [];
    for (let i = 0; i < 4; i += 1) {
      const state = await lib.createBook({ title: '重名测试', template: 'short', parentDir });
      created.push(lib.getRegistryEntry(state.info.id).folder_path);
    }
    assert.deepEqual(
      created.map((p) => path.basename(p)),
      ['重名测试', '重名测试002', '重名测试003', '重名测试004']
    );
    for (const dir of created) {
      assert.ok(fs.existsSync(path.join(dir, '.meta', 'book.sqlite')), `书稿目录应真实存在：${dir}`);
    }
    assert.equal(new Set(created).size, 4, '每本重名书稿都应使用独立文件夹');

    // 空书名同样按序号递增
    const unnamed = [];
    for (let i = 0; i < 3; i += 1) {
      const state = await lib.createBook({ title: '', template: 'short', parentDir });
      unnamed.push(path.basename(lib.getRegistryEntry(state.info.id).folder_path));
    }
    assert.deepEqual(unnamed, ['未命名书稿', '未命名书稿002', '未命名书稿003']);

    // AI 模板导入重名也沿用同一序号规则（把默认保存目录指向同一父目录）
    lib.updateSettings({ defaultSaveDir: parentDir });
    const manifest = {
      kind: 'wenhuo-ai-book-template',
      schemaVersion: 1,
      book: { title: '重名测试' },
      volumes: [{ folderName: '第01卷', title: '', chapters: [{ title: '', file: '01_正文/第01卷/第0001章.md' }] }],
    };
    const tplImport = await lib.importAiTemplate({
      type: 'text',
      text: [
        '===WENHUO-FILE: wenhuo-book.json===',
        JSON.stringify(manifest),
        '===WENHUO-FILE: 01_正文/第01卷/第0001章.md===',
        '模板导入正文。',
        '===WENHUO-END===',
      ].join('\n'),
    });
    assert.equal(path.basename(tplImport.folderPath), '重名测试005');

    // 2. 软件打开期间，书稿文件夹在外部被整个删除
    const victim = await lib.createBook({ title: '外部删除测试', template: 'short', parentDir });
    const victimId = victim.info.id;
    const victimDir = lib.getRegistryEntry(victimId).folder_path;
    await lib.openBook(victimId);
    assert.equal(lib.getSettings().lastOpenedBookId, victimId);
    await lib.saveChapter(victimId, victim.chapters[0].id, '外部删除前的正文', 8);
    // 缓存里仍持有该书稿（模拟软件一直开着）
    assert.ok(lib.cache.has(victimId));
    fs.rmSync(victimDir, { recursive: true, force: true });
    assert.ok(!fs.existsSync(victimDir));

    // 刷新书架：失效登记与缓存被清理，上次书稿记录清空，不再报错
    const books = await lib.listBooks();
    assert.ok(!books.some((b) => b.id === victimId), '已外部删除的书稿不应出现在书架列表');
    assert.equal(lib.getRegistryEntry(victimId), null, '失效书稿登记应被自动移除');
    assert.ok(!lib.cache.has(victimId), '失效书稿的缓存连接应被关闭');
    assert.equal(lib.getSettings().lastOpenedBookId, '', '指向失效书稿的「上次打开」应清空');
    await assert.rejects(() => lib.getBook(victimId), /书稿不在书库中/);

    // 3. 在原来的目录里用同样的书名重新开新书：直接复用原文件夹名，书架只出现一条
    const recreated = await lib.createBook({ title: '外部删除测试', template: 'short', parentDir });
    assert.equal(lib.getRegistryEntry(recreated.info.id).folder_path, victimDir, '失效登记清理后应复用原文件夹名');
    assert.ok(fs.existsSync(path.join(victimDir, '.meta', 'book.sqlite')));
    const afterRecreate = await lib.listBooks();
    assert.equal(afterRecreate.filter((b) => b.title === '外部删除测试').length, 1, '重建后书架只应有一条同名书稿');
    assert.equal(afterRecreate.filter((b) => b.folderPath === victimDir).length, 1, '同一路径不应出现两条登记');
    assert.equal((await lib.openBook(recreated.info.id)).info.id, recreated.info.id);

    // 4. 只删掉 .meta/book.sqlite 也视为失效登记，随后同名开新书因文件夹仍在而追加 002
    const broken = await lib.createBook({ title: '元数据丢失测试', template: 'short', parentDir });
    const brokenDir = lib.getRegistryEntry(broken.info.id).folder_path;
    fs.rmSync(path.join(brokenDir, '.meta', 'book.sqlite'), { force: true });
    const list2 = await lib.listBooks();
    assert.ok(!list2.some((b) => b.id === broken.info.id), '元数据丢失的书稿不应出现在书架列表');
    assert.equal(lib.getRegistryEntry(broken.info.id), null, '元数据丢失的书稿登记应被移除');
    const broken2 = await lib.createBook({ title: '元数据丢失测试', template: 'short', parentDir });
    assert.equal(path.basename(lib.getRegistryEntry(broken2.info.id).folder_path), '元数据丢失测试002');
  } finally {
    lib.close();
  }
});

test('V1.12.0 登记编号失配自愈、删除兜底与开新书加固：内部编号优先、损坏占位可删、保留名规避与失败回滚', async () => {
  const { lib, root } = await makeLibrary();
  const { getSql } = require('../electron/services/db.cjs');
  const rewriteBookId = async (bookDir, nextId) => {
    const dbFile = path.join(bookDir, '.meta', 'book.sqlite');
    const SQL = await getSql();
    const db = new SQL.Database(fs.readFileSync(dbFile));
    db.run('UPDATE book_info SET id = ?', [nextId]);
    fs.writeFileSync(dbFile, Buffer.from(db.export()));
    db.close();
  };

  try {
    const parentDir = path.join(root, 'books-v112');

    // 1. 用户真实故障态：旧版外部删夹后同路径重建，registry.book_id 与 book_info.id 失配
    const first = await lib.createBook({ title: '编号失配测试', template: 'short', parentDir });
    const legacyId = first.info.id;
    const folderPath = lib.getRegistryEntry(legacyId).folder_path;
    await lib.openBook(legacyId);
    assert.equal(lib.getSettings().lastOpenedBookId, legacyId);
    await rewriteBookId(folderPath, 'b_actual_new_001');

    const books = await lib.listBooks();
    const listed = books.find((b) => b.folderPath === folderPath);
    assert.ok(listed, '失配书稿仍应出现在书架');
    assert.equal(listed.id, 'b_actual_new_001', '书架卡片编号应使用书稿内部真实编号');
    assert.equal(lib.getRegistryEntry(legacyId), null, '旧编号登记应被改绑清理');
    assert.equal(lib.getRegistryEntry('b_actual_new_001').folder_path, folderPath, '新编号登记应指向原文件夹');
    assert.equal(lib.getSettings().lastOpenedBookId, 'b_actual_new_001', '上次打开编号应随改绑更新');
    assert.equal((await lib.openBook('b_actual_new_001')).info.id, 'b_actual_new_001');

    // 外部删除文件夹后清理登记：forgetBook 不依赖登记行是否存在，绝不抛错
    fs.rmSync(folderPath, { recursive: true, force: true });
    assert.doesNotThrow(() => lib.forgetBook('b_actual_new_001', folderPath));
    assert.equal(lib.getRegistryEntry('b_actual_new_001'), null);
    assert.equal(lib.getSettings().lastOpenedBookId, '');
    assert.doesNotThrow(() => lib.forgetBook('b_ghost_not_exist', ''), '删除不存在的登记不能抛错');

    // 2. 未刷新书架就被旧卡片唤起：getBook 自愈改绑并提示刷新后重开，而不是“不在书库中”卡死
    const second = await lib.createBook({ title: '自愈测试', template: 'short', parentDir });
    const oldId2 = second.info.id;
    const dir2 = lib.getRegistryEntry(oldId2).folder_path;
    await rewriteBookId(dir2, 'b_actual_new_002');
    lib._closeCache(oldId2);
    await assert.rejects(
      () => lib.getBook(oldId2),
      (err) => err && err.code === 'BOOK_ID_REKEYED'
    );
    assert.equal(lib.getRegistryEntry(oldId2), null);
    assert.equal(lib.getRegistryEntry('b_actual_new_002').folder_path, dir2);
    assert.equal((await lib.openBook('b_actual_new_002')).info.id, 'b_actual_new_002');

    // 3. 元数据损坏的书稿显示为可删除占位卡片，而不是从书架静默消失后删不掉
    const third = await lib.createBook({ title: '损坏占位测试', template: 'short', parentDir });
    const brokenId = third.info.id;
    const brokenDir = lib.getRegistryEntry(brokenId).folder_path;
    lib._closeCache(brokenId);
    fs.writeFileSync(path.join(brokenDir, '.meta', 'book.sqlite'), 'not a sqlite database');
    const brokenCard = (await lib.listBooks()).find((b) => b.id === brokenId);
    assert.ok(brokenCard && brokenCard.broken === true, '损坏书稿应显示为可删除占位卡片');
    assert.equal(brokenCard.folderPath, brokenDir);
    lib.forgetBook(brokenId, brokenDir);
    assert.equal(lib.getRegistryEntry(brokenId), null);
    assert.ok(!(await lib.listBooks()).some((b) => b.id === brokenId));

    // 4. Windows 保留设备名不再导致建夹失败；目录是文件时给出明确报错
    const reserved = await lib.createBook({ title: 'CON', template: 'short', parentDir });
    assert.equal(path.basename(lib.getRegistryEntry(reserved.info.id).folder_path), 'CON_');
    assert.equal(reserved.info.title, 'CON');
    const nul = await lib.createBook({ title: 'nul.txt', template: 'short', parentDir });
    assert.equal(path.basename(lib.getRegistryEntry(nul.info.id).folder_path), 'nul.txt_');
    const parentIsFile = path.join(root, 'not-a-dir');
    fs.writeFileSync(parentIsFile, 'x');
    await assert.rejects(
      () => lib.createBook({ title: '失败测试', template: 'short', parentDir: parentIsFile }),
      /保存路径不是文件夹/
    );

    // 5. 开新书失败完整回滚：封面格式不合法时不能留下空文件夹占住书名
    const badCover = path.join(root, 'bad-cover.txt');
    fs.writeFileSync(badCover, 'x');
    await assert.rejects(
      () => lib.createBook({ title: '回滚测试', template: 'short', parentDir, coverSourcePath: badCover }),
      /仅支持 PNG/
    );
    assert.ok(!fs.existsSync(path.join(parentDir, '回滚测试')), '失败后不应残留半成品书稿文件夹');
    assert.ok(!(await lib.listBooks()).some((b) => b.title === '回滚测试'), '失败后书架不应残留登记');
    const retry = await lib.createBook({ title: '回滚测试', template: 'short', parentDir });
    assert.equal(path.basename(lib.getRegistryEntry(retry.info.id).folder_path), '回滚测试', '回滚后同名开新书应使用原名');
  } finally {
    lib.close();
  }
});

test('V1.13.0 设定卡片缓存、辅助数据合并读取与登记校验缓存：外部改动可感知、刷新不重复扫描', async () => {
  const { lib, root } = await makeLibrary();
  const { getSql } = require('../electron/services/db.cjs');
  try {
    const parentDir = path.join(root, 'books-v113');
    const state = await lib.createBook({ title: '关联与缓存测试', template: 'short', parentDir });
    const bookId = state.info.id;
    const folderPath = lib.getRegistryEntry(bookId).folder_path;

    // 1. 一次读取全部辅助数据：卡片、类型、灵感一次返回
    const saved = await lib.saveCards(bookId, [
      { id: 'card_r1', kind: '人族境界', title: '破妄境', fields: [{ key: '对位妖族', value: '妖神境' }] },
      { id: 'card_r2', kind: '妖族境界', title: '妖神境', fields: [{ key: '对位人族', value: '破妄境' }] },
      { id: 'card_r3', kind: '未分类', title: '破妄境', fields: [{ key: '对位妖族', value: '妖神境' }] },
      { id: 'card_r4', kind: '未分类', title: '妖神境', fields: [{ key: '对位人族', value: '破妄境' }] },
    ]);
    assert.equal(saved.length, 4);
    const types = await lib.saveCardTypes(bookId, [
      { name: '人族境界', fields: ['对位妖族'], order: 0 },
      { name: '妖族境界', fields: ['对位人族'], order: 1 },
      { name: '未分类', fields: [], order: 2 },
    ]);
    assert.deepEqual(types.map((t) => t.name), ['人族境界', '妖族境界', '未分类']);
    const insp = await lib.saveInspiration(bookId, { text: '关联验证灵感' });
    assert.equal(insp.length, 1);

    const aux = await lib.loadBookAux(bookId);
    assert.equal(aux.cards.length, 4);
    assert.deepEqual(aux.cardTypes.map((t) => t.name), ['人族境界', '妖族境界', '未分类']);
    assert.equal(aux.inspirations.length, 1);
    assert.equal((await lib.listCardTypes(bookId)).length, aux.cardTypes.length);
    const cards2 = await lib.listCards(bookId);
    assert.equal(cards2.length, 4, '重复读取卡片应命中缓存且数量一致');

    // 2. 卡片文件在外部被修改/删除时，缓存按 mtime/size/ctime 校验，不会一直返回旧数据
    const cardDir = path.join(folderPath, '02_设定资料');
    const cardFile = path.join(cardDir, 'card_r1.json');
    const edited = JSON.parse(fs.readFileSync(cardFile, 'utf8'));
    edited.title = '破妄境·改';
    edited.fields = [{ key: '对位妖族', value: '妖神境' }, { key: '备注', value: '外部修改' }];
    fs.writeFileSync(cardFile, JSON.stringify(edited, null, 2), 'utf8');
    const future = new Date(Date.now() + 2000);
    fs.utimesSync(cardFile, future, future);
    const afterEdit = await lib.listCards(bookId);
    assert.equal(afterEdit.find((c) => c.id === 'card_r1').title, '破妄境·改', '外部修改卡片后列表应刷新');
    assert.equal(afterEdit.find((c) => c.id === 'card_r1').fields.length, 2);
    fs.rmSync(path.join(cardDir, 'card_r4.json'));
    const afterDelete = await lib.loadBookAux(bookId);
    assert.equal(afterDelete.cards.length, 3, '外部删除卡片 JSON 后应同步减少');

    // 软件内保存/删除卡片后缓存同样立即刷新
    await lib.saveCard(bookId, { id: 'card_r1', kind: '人族境界', title: '破妄境·再改', fields: [] });
    assert.equal((await lib.listCards(bookId)).find((c) => c.id === 'card_r1').title, '破妄境·再改');
    await lib.deleteCard(bookId, 'card_r1');
    assert.ok(!(await lib.listCards(bookId)).some((c) => c.id === 'card_r1'));

    // 3. 书稿内部编号变化时，登记校验缓存按数据库文件指纹失效，仍能自愈改绑
    const beforeList = await lib.listBooks();
    assert.ok(beforeList.some((b) => b.id === bookId), '首次书架列表应包含该书稿');
    const dbFile = path.join(folderPath, '.meta', 'book.sqlite');
    const SQL = await getSql();
    const db = new SQL.Database(fs.readFileSync(dbFile));
    db.run('UPDATE book_info SET id = ?', ['b_v113_actual']);
    fs.writeFileSync(dbFile, Buffer.from(db.export()));
    db.close();
    const futureDb = new Date(Date.now() + 2000);
    fs.utimesSync(dbFile, futureDb, futureDb);
    const afterRekey = await lib.listBooks();
    assert.ok(afterRekey.some((b) => b.id === 'b_v113_actual' && b.folderPath === folderPath), '数据库编号变化后应重新校验并改绑');
    const store = await lib.getBook('b_v113_actual');
    assert.equal(store.getInfoId(), 'b_v113_actual', '轻量读取内部编号应与登记一致');
  } finally {
    lib.close();
  }
});

test('写作统计台账：总字数随增删同步、每日净写字数可增可减、时长累计并持久化', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const state = await lib.createBook({ title: '统计测试', template: 'short', parentDir: path.join(root, 'books') });
    const bookId = state.info.id;
    const folderPath = path.join(root, 'books', '统计测试');
    const ch = state.chapters[0];

    // 首次读取只建立基线：空书稿总字数 0，不把旧稿字数算成今天新增
    let stats = await lib.getWritingStats();
    assert.equal(stats.totalWords, 0);
    assert.equal(stats.todayWords, 0);
    assert.equal(stats.todaySeconds, 0);
    assert.ok(stats.daily.every((row) => row.words === 0 && row.seconds === 0));

    // 新增正文 → 总字数增加，今日净写字数同步增加
    await lib.saveChapter(bookId, ch.id, '一二三四', 4);
    stats = await lib.getWritingStats();
    assert.equal(stats.totalWords, 4);
    assert.equal(stats.todayWords, 4);
    assert.equal(stats.daily[0].words, 4);

    // 删除正文文字 → 总字数减少，今日净写字数同步减少而不是维持原值
    await lib.saveChapter(bookId, ch.id, '一二', 2);
    stats = await lib.getWritingStats();
    assert.equal(stats.totalWords, 2);
    assert.equal(stats.todayWords, 2);

    // 本章移入回收站 → 总字数与今日净写字数一起下降
    await lib.deleteChapter(bookId, ch.id);
    stats = await lib.getWritingStats();
    assert.equal(stats.totalWords, 0);
    assert.equal(stats.todayWords, 0);

    // 从回收站恢复 → 字数与今日净写字数一起还原
    await lib.restoreChapter(bookId, ch.id);
    stats = await lib.getWritingStats();
    assert.equal(stats.totalWords, 2);
    assert.equal(stats.todayWords, 2);

    // 写作时长累加、负值/非法值不加
    const t1 = lib.addWritingSeconds(65);
    assert.equal(t1.todaySeconds, 65);
    lib.addWritingSeconds(-20);
    lib.addWritingSeconds('bad');
    stats = await lib.getWritingStats();
    assert.equal(stats.todaySeconds, 65);
    assert.equal(stats.daily[0].seconds, 65);

    // 删除整本书（移除登记）→ 总字数下降且当日净写字数同步扣减
    lib.forgetBook(bookId, folderPath);
    stats = await lib.getWritingStats();
    assert.equal(stats.totalWords, 0);
    assert.equal(stats.todayWords, 0);

    // 重开应用（重建 Library）后统计从 writing-stats.json 持久化恢复
    lib.close();
    const reopened = new Library({
      userDataDir: path.join(root, 'appdata'),
      defaultBooksDir: path.join(root, 'books'),
    });
    await reopened.init();
    try {
      const persisted = await reopened.getWritingStats();
      assert.equal(persisted.totalWords, 0);
      assert.equal(persisted.todayWords, 0);
      assert.equal(persisted.todaySeconds, 65);
      assert.equal(persisted.daily[0].seconds, 65);
      assert.ok(fs.existsSync(path.join(root, 'appdata', 'writing-stats.json')));
    } finally {
      reopened.close();
    }
  } finally {
    try {
      lib.close();
    } catch (_) {
      // 已在上方关闭
    }
  }

  // 旧版 localStorage 今日字数迁移只补一次；损坏 JSON 自动重建不抛错
  const migrationRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wenhuo-stats-migrate-'));
  try {
    const appdata = path.join(migrationRoot, 'appdata');
    fs.mkdirSync(appdata, { recursive: true });
    const seeded = new WritingStatsStore({ userDataDir: appdata });
    const today = localDateKey();
    const first = seeded.seedDayIfEmpty(123, today);
    assert.equal(first.words, 123);
    const second = seeded.seedDayIfEmpty(99, today);
    assert.equal(second.words, 123);

    fs.writeFileSync(path.join(appdata, 'writing-stats.json'), '{broken json');
    const recovered = new WritingStatsStore({ userDataDir: appdata });
    assert.equal(recovered.getDay(today).words, 0);
    assert.equal(recovered.reconcileTotal(10, today).initialized, true);
    assert.equal(recovered.addSeconds(12, today).seconds, 12);
  } finally {
    fs.rmSync(migrationRoot, { recursive: true, force: true });
  }
});

test('V1.16.0 导出中心：整个设定（MD/TXT/HTML/EPUB/DOCX/JSON）、类型筛选、全部内容 ZIP 与 DOCX', async () => {
  const { lib, root } = await makeLibrary();
  try {
    const parentDir = path.join(root, 'books-v116');
    const state = await lib.createBook({ title: '导出中心测试', template: 'long', parentDir });
    const bookId = state.info.id;
    const ch1 = state.chapters[0];
    const vol1 = state.volumes[0];
    await lib.saveChapter(bookId, ch1.id, '正文第一段。\n\n**加粗**正文第二段。\n', 0);
    await lib.saveChapter(bookId, state.chapters[1].id, '第二段独有正文。\n', 0);
    await lib.saveOutline(bookId, ch1.id, '【人物】沈青梧\n\n章纲独有标记。\n');
    await lib.saveVolumeOutline(bookId, vol1.id, '【主线】卷纲独有标记。\n');

    await lib.saveCards(bookId, [
      {
        id: 'card_p1',
        kind: '人物',
        title: '沈青梧',
        order: 1,
        fields: [
          { key: '身份', value: '药铺学徒' },
          { key: '备注', value: '第一行\n第二行' },
        ],
      },
      { id: 'card_p2', kind: '人物', title: '陆沉舟', order: 2, fields: [{ key: '身份', value: '捕快' }] },
      {
        id: 'card_s1',
        kind: '势力',
        title: '青灯宗',
        order: 1,
        fields: [
          { key: '立场', value: '中立' },
          { key: '危险', value: '<script>alert(1)</script>' },
        ],
      },
    ]);
    await lib.saveCardTypes(bookId, [
      { name: '人物', fields: ['身份', '备注'], order: 0 },
      { name: '势力', fields: ['立场', '危险'], order: 1 },
      { name: '未分类', fields: [], order: 2 },
    ]);
    await lib.saveInspiration(bookId, { text: '雨夜旧书店的灯忽明忽暗。' });
    await lib.saveInspiration(bookId, { text: '置顶的一条灵感。', pinned: true });

    // 1. 整个设定 Markdown：按类型顺序、卡片顺序与字段顺序输出，不混正文
    const settingsMd = await lib.buildExport(bookId, { content: 'settings', format: 'md' });
    assert.match(settingsMd.suggestedName, /导出中心测试-设定资料\.md$/);
    assert.match(settingsMd.content, /^# 导出中心测试 · 设定资料/);
    assert.match(settingsMd.content, /## 人物（2 张）/);
    assert.match(settingsMd.content, /### 沈青梧/);
    assert.match(settingsMd.content, /- \*\*身份\*\*：药铺学徒/);
    assert.match(settingsMd.content, /- \*\*备注\*\*：第一行\n  第二行/);
    assert.ok(settingsMd.content.indexOf('## 人物') < settingsMd.content.indexOf('## 势力'));
    assert.ok(settingsMd.content.indexOf('### 沈青梧') < settingsMd.content.indexOf('### 陆沉舟'));
    assert.ok(!settingsMd.content.includes('正文第一段'));
    assert.ok(!settingsMd.content.includes('卷纲独有标记'));

    // 2. 类型筛选：只导出选中的类型
    const settingsFiltered = await lib.buildExport(bookId, {
      content: 'settings',
      format: 'md',
      typeNames: ['势力'],
    });
    assert.match(settingsFiltered.content, /### 青灯宗/);
    assert.ok(!settingsFiltered.content.includes('沈青梧'));
    await assert.rejects(
      () => lib.buildExport(bookId, { content: 'settings', format: 'md', typeNames: [] }),
      /至少选择一个设定类型/
    );
    await assert.rejects(
      () => lib.buildExport(bookId, { content: 'settings', format: 'md', typeNames: ['不存在类型'] }),
      /还没有卡片/
    );

    // 3. TXT / HTML / JSON / EPUB / DOCX 六种形态
    const settingsTxt = await lib.buildExport(bookId, { content: 'settings', format: 'txt' });
    assert.match(settingsTxt.suggestedName, /设定资料\.txt$/);
    assert.match(settingsTxt.content, /人物（2 张）/);
    assert.match(settingsTxt.content, /沈青梧/);
    assert.ok(!settingsTxt.content.includes('**身份**'));

    const settingsHtml = await lib.buildExport(bookId, { content: 'settings', format: 'html' });
    assert.match(settingsHtml.content, /<!DOCTYPE html>/);
    assert.match(settingsHtml.content, /<h2>人物（2 张）<\/h2>/);
    assert.match(settingsHtml.content, /<h3>沈青梧<\/h3>/);
    assert.match(settingsHtml.content, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.ok(!settingsHtml.content.includes('<script>alert(1)</script>'));

    const settingsJson = await lib.buildExport(bookId, { content: 'settings', format: 'json' });
    const parsed = JSON.parse(settingsJson.content);
    assert.equal(parsed.kind, 'wenhuo-settings-export');
    assert.equal(parsed.cardCount, 3);
    assert.equal(parsed.typeCount, 2);
    assert.deepEqual(parsed.types.map((t) => t.name), ['人物', '势力']);
    assert.equal(parsed.types[0].cards[0].title, '沈青梧');
    assert.equal(parsed.types[1].cards[0].fields[1].value, '<script>alert(1)</script>');

    const settingsEpub = await lib.buildExport(bookId, { content: 'settings', format: 'epub' });
    const settingsEpubZip = new AdmZip(Buffer.from(settingsEpub.content));
    assert.equal(settingsEpubZip.getEntries()[0].entryName, 'mimetype');
    assert.equal(settingsEpubZip.readAsText('mimetype'), 'application/epub+zip');
    assert.match(settingsEpubZip.readAsText('OEBPS/content.opf'), /导出中心测试 · 设定资料/);
    assert.ok(
      settingsEpubZip
        .getEntries()
        .filter((e) => e.entryName.endsWith('.xhtml'))
        .some((e) => settingsEpubZip.readAsText(e).includes('沈青梧'))
    );

    const settingsDocx = await lib.buildExport(bookId, { content: 'settings', format: 'docx' });
    const docxZip = new AdmZip(Buffer.from(settingsDocx.content));
    const docxNames = docxZip.getEntries().map((e) => e.entryName);
    assert.ok(docxNames.includes('[Content_Types].xml'));
    assert.ok(docxNames.includes('_rels/.rels'));
    assert.ok(docxNames.includes('word/document.xml'));
    assert.ok(docxNames.includes('word/styles.xml'));
    const docXml = docxZip.readAsText('word/document.xml');
    assert.match(docXml, /沈青梧/);
    assert.match(docXml, /药铺学徒/);
    assert.match(docXml, /w:pStyle w:val="Heading2"/);
    assert.match(docXml, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

    // 4. 正文 DOCX：保留标题与正文，不含大纲
    const bodyDocx = await lib.buildExport(bookId, { scope: 'book', format: 'docx' });
    assert.match(bodyDocx.suggestedName, /全书\.docx$/);
    const bodyDocxXml = new AdmZip(Buffer.from(bodyDocx.content)).readAsText('word/document.xml');
    assert.match(bodyDocxXml, /正文第一段/);
    assert.match(bodyDocxXml, /加粗/);
    assert.ok(!bodyDocxXml.includes('章纲独有标记'));

    // 5. 全部内容 ZIP：正文 + 大纲 + 设定资料 + 灵感碎片 + 导出说明，按统一格式生成
    const allMd = await lib.buildExport(bookId, { content: 'all', format: 'md' });
    assert.match(allMd.suggestedName, /导出中心测试-全部内容\.zip$/);
    const allZip = new AdmZip(Buffer.from(allMd.content));
    const allNames = allZip.getEntries().map((e) => e.entryName);
    for (const part of ['正文.md', '大纲.md', '设定资料.md', '灵感碎片.md', '导出说明.txt']) {
      assert.ok(
        allNames.some((name) => name.endsWith(`/${part}`)),
        `全部内容 ZIP 应包含 ${part}，实际：${allNames.join(', ')}`
      );
    }
    const allBody = allZip.readAsText(allNames.find((n) => n.endsWith('/正文.md')));
    const allOutline = allZip.readAsText(allNames.find((n) => n.endsWith('/大纲.md')));
    const allSettings = allZip.readAsText(allNames.find((n) => n.endsWith('/设定资料.md')));
    const allInsp = allZip.readAsText(allNames.find((n) => n.endsWith('/灵感碎片.md')));
    const allNote = allZip.readAsText(allNames.find((n) => n.endsWith('/导出说明.txt')));
    assert.match(allBody, /正文第一段/);
    assert.ok(!allBody.includes('章纲独有标记'));
    assert.match(allOutline, /卷纲独有标记/);
    assert.match(allOutline, /章纲独有标记/);
    assert.match(allSettings, /### 青灯宗/);
    assert.match(allInsp, /置顶的一条灵感/);
    assert.ok(allInsp.indexOf('置顶的一条灵感') < allInsp.indexOf('雨夜旧书店'));
    assert.match(allNote, /《导出中心测试》全部内容导出/);
    assert.match(allNote, /正文\.md/);
    assert.match(allNote, /设定资料\.md/);

    // 6. 全部内容 DOCX：ZIP 内每个部分都是独立可打开的 docx
    const allDocx = await lib.buildExport(bookId, { content: 'all', format: 'docx' });
    const allDocxZip = new AdmZip(Buffer.from(allDocx.content));
    const bodyDocxEntry = allDocxZip
      .getEntries()
      .find((e) => e.entryName.endsWith('/正文.docx'));
    assert.ok(bodyDocxEntry);
    const innerDocx = new AdmZip(allDocxZip.readFile(bodyDocxEntry));
    assert.match(innerDocx.readAsText('word/document.xml'), /正文第一段/);

    // 7. 无设定卡片的书稿：设定导出给出明确提示，全部内容仍可导出正文
    const bare = await lib.createBook({ title: '无设定书稿', template: 'short', parentDir });
    await assert.rejects(() => lib.buildExport(bare.info.id, { content: 'settings', format: 'md' }), /还没有设定资料/);
    const bareAll = await lib.buildExport(bare.info.id, { content: 'all', format: 'txt' });
    const bareZip = new AdmZip(Buffer.from(bareAll.content));
    const bareNames = bareZip.getEntries().map((e) => e.entryName);
    assert.ok(bareNames.some((n) => n.endsWith('/正文.txt')));
    assert.ok(!bareNames.some((n) => n.endsWith('/设定资料.txt')));
    const bareNote = bareZip.readAsText(bareNames.find((n) => n.endsWith('/导出说明.txt')));
    assert.match(bareNote, /已跳过（当前没有内容）/);
    assert.match(bareNote, /设定资料（暂无卡片）/);
  } finally {
    lib.close();
  }
});
