/**
 * Electron 端到端冒烟测试：书架 → 开新书 → 写作/自动保存 → 源码 → 状态不锁 → 快照回滚
 * → 检索替换 → 设定/灵感 → 拖入导入 → 回收站 → 主题 → 归档恢复 → 备份 → 重启持久化 → 导出
 * 运行：node tests/e2e.cjs
 * 服务需求：REQ-001 → REQ-061 关键链路；对应功能：FEAT-045、FEAT-046、FEAT-047、FEAT-048（Electron 端到端冒烟）
 */
'use strict';

const path = require('path');
const fs = require('fs');
const assert = require('assert');
const AdmZip = require('adm-zip');
const { _electron: electron } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const E2E_DIR = path.join(ROOT, '.e2e');
const USER_DATA = path.join(E2E_DIR, 'userdata');
const BOOKS_DIR = path.join(E2E_DIR, 'books');
const ELECTRON_PATH = require('electron');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...args) => console.log('[e2e]', ...args);

async function waitFor(fn, timeout = 8000, interval = 120) {
  const start = Date.now();
  let lastErr;
  while (Date.now() - start < timeout) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (err) {
      lastErr = err;
    }
    await sleep(interval);
  }
  throw lastErr || new Error('waitFor timeout');
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function chapterFile() {
  const files = walk(BOOKS_DIR).filter((f) => f.endsWith('.md'));
  const target = files.find((f) => f.includes(`${path.sep}第01卷${path.sep}`) && path.basename(f) === '第0001章.md');
  assert(target, '找不到第01卷第0001章的 Markdown 正文文件');
  return target;
}

function readChapter() {
  return fs.readFileSync(chapterFile(), 'utf8');
}

const pageErrors = [];

async function launchApp() {
  const app = await electron.launch({
    executablePath: ELECTRON_PATH,
    args: [ROOT, `--user-data-dir=${USER_DATA}`],
    cwd: ROOT,
    timeout: 60000,
  });
  const page = await app.firstWindow();
  page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // 离线红线测试主动 fetch 外网，Chromium 会输出这条被拦截日志，属于预期
      if (text.includes('ERR_BLOCKED_BY_CLIENT')) return;
      pageErrors.push(`console.error: ${text}`);
    }
  });
  await page.waitForSelector('.app-root', { timeout: 20000 });
  return { app, page };
}

async function waitShelf(page) {
  await page.waitForSelector('.shelf', { timeout: 20000 });
  await sleep(350);
}

async function waitWriter(page) {
  await page.waitForSelector('.writer', { timeout: 20000 });
  await page.waitForSelector('.ProseMirror, .source-input', { timeout: 12000 });
  await sleep(400);
}

(async () => {
  fs.rmSync(E2E_DIR, { recursive: true, force: true });
  fs.mkdirSync(BOOKS_DIR, { recursive: true });

  let app;
  let page;

  try {
    ({ app, page } = await launchApp());
    await waitShelf(page);
    log('1. 启动进入书架');

    const boot = await page.evaluate(() => window.wenhuo.invoke('app:bootstrap'));
    log('userData =', boot.paths.userDataDir);
    assert(boot.paths.userDataDir.toLowerCase().startsWith(E2E_DIR.toLowerCase()), `用户数据目录未隔离：${boot.paths.userDataDir}`);
    assert.strictEqual(boot.version, '1.5.0');

    const offline = await page.evaluate(async () => {
      try {
        await fetch('https://example.com/', { cache: 'no-store' });
        return 'reachable';
      } catch (_) {
        return 'blocked';
      }
    });
    assert.strictEqual(offline, 'blocked', '外网请求应被主进程离线拦截');
    log('2. 离线拦截生效（fetch 外网被阻止）');

    // 把默认书稿目录改到隔离目录，刷新使其进入渲染层 store
    await page.evaluate(
      (dir) => window.wenhuo.invoke('settings:update', { defaultSaveDir: dir }),
      BOOKS_DIR
    );
    await page.reload();
    await waitShelf(page);
    await page.screenshot({ path: path.join(E2E_DIR, '01-shelf-empty.png') });

    // 开新书：留空书名、默认长篇分卷模板
    await page.click('.shelf-top .btn-primary');
    await page.waitForSelector('.modal');
    assert.strictEqual(await page.inputValue('.modal input[placeholder="未命名书稿"]'), '');
    const pathBox = await page.textContent('.path-box');
    assert(pathBox.includes(BOOKS_DIR), `开新书弹窗保存路径未使用默认目录：${pathBox}`);
    await page.click('.modal-foot .btn-primary');
    await waitWriter(page);
    log('3. 开新书成功（书名留空，进入写作页）');

    assert.strictEqual(await page.getAttribute('.book-title-input', 'placeholder'), '未命名书稿');
    assert.strictEqual(await page.locator('.volume-row').count(), 3, '长篇模板初始 3 卷');
    assert.strictEqual(await page.locator('.chapter-row').count(), 3, '长篇模板每卷 1 章');

    // 章节头紧凑布局：第N章 + 可选章节名 + 正文紧贴
    assert.strictEqual((await page.textContent('.chapter-ordinal')).trim(), '第1章', '章节头应显示「第1章」');
    assert.strictEqual(await page.getAttribute('.chapter-title-input', 'placeholder'), '章节名（可留空）');
    const layout = await page.evaluate(() => {
      const top = document.querySelector('.writer-top').getBoundingClientRect();
      const head = document.querySelector('.chapter-heading').getBoundingClientRect();
      const pm = document.querySelector('.ProseMirror').getBoundingClientRect();
      return { topGap: head.top - top.bottom, bodyGap: pm.top - head.bottom };
    });
    assert(layout.topGap < 32, `写作区顶部留白过大：${layout.topGap}px`);
    assert(layout.bodyGap < 44, `章节头与正文间距过大：${layout.bodyGap}px`);
    log('3b. 写作页紧凑章节头「第1章 + 可选章节名」，正文紧贴开写');

    // 目录层级：章行相对卷行向右缩进，并用左侧导轨强化「章属于卷」的从属关系
    const treeIndent = await page.evaluate(() => {
      const vol = document.querySelector('.volume-row .row-name').getBoundingClientRect();
      const ch = document.querySelector('.chapter-row .row-name').getBoundingClientRect();
      const rail = document.querySelector('.chapter-row .chapter-rail').getBoundingClientRect();
      return { delta: Math.round(ch.left - vol.left), railGap: Math.round(ch.left - rail.left) };
    });
    assert(treeIndent.delta >= 8 && treeIndent.delta <= 20, `章行相对卷行缩进不合理：${treeIndent.delta}px`);
    assert(treeIndent.railGap >= 8, `章行文字与层级导轨间距过小：${treeIndent.railGap}px`);
    log(`3b2. 目录层级清晰：章行相对卷行缩进 ${treeIndent.delta}px，并带左侧层级导轨`);

    // 全局快捷键：写作页内也能用 Ctrl+N 直接开新书（Esc 取消，不丢当前书稿）
    await page.keyboard.press('Control+n');
    await page.waitForSelector('.modal:has-text("开新书")');
    await page.keyboard.press('Escape');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    assert((await page.textContent('.chapter-ordinal')).trim() === '第1章', '取消开新书后应仍停留在当前书稿');
    log('3b3. 写作页全局快捷键 Ctrl+N 可打开开新书弹窗并安全取消');

    // 目录卷名：第N卷 + 自定义卷名，可显式编辑
    const firstVolSeq = (await page.textContent('.volume-row .row-seq')).trim();
    assert.strictEqual(firstVolSeq, '第1卷');
    await page.click('.volume-row .row-edit');
    await page.waitForSelector('.row-edit-input');
    await page.fill('.row-edit-input', '风起');
    await page.keyboard.press('Enter');
    await waitFor(async () => (await page.textContent('.volume-row .row-title').catch(() => '')).includes('风起'));
    const firstVolText = await page.textContent('.volume-row');
    assert(firstVolText.includes('第1卷') && firstVolText.includes('风起'), `卷行应同时显示序号与卷名：${firstVolText}`);
    await waitFor(async () => (await page.textContent('.chapter-volume')).includes('第1卷 · 风起'));
    assert.strictEqual((await page.textContent('.chapter-ordinal')).trim(), '第1章', '设置卷名后章节序号不应变化');
    log('3c. 卷名可设置：目录与章节头同时显示「第1卷 · 风起」');

    // 在轻预览编辑器输入两段
    await page.click('.ProseMirror');
    await page.keyboard.type('第一段测试文字，落笔于文火。');
    await page.keyboard.press('Enter');
    await page.keyboard.type('第二段：状态不锁定，完结后仍能改稿。');
    await sleep(1300);
    const saveText = await page.textContent('.save-state');
    assert(saveText.includes('已保存'), `自动保存状态异常：${saveText}`);
    assert(readChapter().includes('第一段测试文字，落笔于文火。'), 'Markdown 文件未落盘第一段');
    assert(readChapter().includes('第二段：状态不锁定，完结后仍能改稿。'), 'Markdown 文件未落盘第二段');

    // 正文首行左边缘与章节头左边缘对齐，不再有 2em 首行缩进
    const align = await page.evaluate(() => {
      const head = document.querySelector('.chapter-heading').getBoundingClientRect();
      const firstP = document.querySelector('.ProseMirror p');
      const range = document.createRange();
      range.setStart(firstP.firstChild, 0);
      range.setEnd(firstP.firstChild, 1);
      return {
        headLeft: head.left,
        textLeft: range.getBoundingClientRect().left,
        indent: parseFloat(getComputedStyle(firstP).textIndent || '0'),
      };
    });
    assert(align.indent < 1, `正文仍存在首行缩进：${align.indent}px`);
    assert(Math.abs(align.textLeft - align.headLeft) <= 2, `正文首行未与章节头左对齐：正文 ${align.textLeft}px / 章节头 ${align.headLeft}px`);
    log('4b. 正文首行与章节头左对齐，无首行缩进');

    // 正文不得进 sqlite
    const dbs = walk(BOOKS_DIR).filter((f) => f.endsWith('book.sqlite'));
    assert(dbs.length >= 1, '应存在书稿局部库 book.sqlite');
    const dbBuf = fs.readFileSync(dbs[0]);
    assert(!dbBuf.includes(Buffer.from('第一段测试文字', 'utf8')), '正文文字不应写入 sqlite');
    log('4. 静默自动保存落盘 Markdown，且 sqlite 中不含正文');

    await page.screenshot({ path: path.join(E2E_DIR, '02-writer-preview.png') });

    // 源码视图
    await page.click('.mode-switch .seg-btn:nth-child(2)');
    await page.waitForSelector('.source-input', { state: 'visible' });
    let srcVal = await page.inputValue('.source-input');
    assert(srcVal.includes('第一段测试文字'), '源码视图应显示当前 Markdown');
    await page.fill('.source-input', `${srcVal.trimEnd()}\n\n源码视图追加一行。\n`);
    await sleep(1300);
    assert(readChapter().includes('源码视图追加一行。'), '源码视图编辑未落盘');
    await page.click('.mode-switch .seg-btn:nth-child(1)');
    await page.waitForSelector('.ProseMirror', { state: 'visible' });
    await sleep(400);
    assert((await page.textContent('.ProseMirror')).includes('源码视图追加一行。'), '切回轻预览后内容缺失');
    log('5. 源码 / 轻预览双视图切换正常');

    // 状态切换为完结后仍可继续写
    await page.selectOption('.status-select', 'completed');
    await sleep(500);
    await page.click('.ProseMirror');
    await page.keyboard.press('Control+End');
    await page.keyboard.type('完结之后继续写，不锁稿。');
    await sleep(1300);
    assert(readChapter().includes('完结之后继续写，不锁稿。'), '标记完结后应仍可修改正文并保存');
    log('6. 状态改为「完结」后仍可继续写作，无只读锁');
    await page.selectOption('.status-select', 'serializing');
    await sleep(300);

    // 快捷键创建手动快照
    await page.keyboard.press('Control+Alt+s');
    await waitFor(async () => (await page.textContent('body')).includes('已为当前章节创建快照'));
    log('7. 快捷键 Ctrl+Alt+S 已创建手动快照');

    // 修改内容后打开快照弹窗回滚
    await page.click('.mode-switch .seg-btn:nth-child(2)');
    await page.waitForSelector('.source-input', { state: 'visible' });
    srcVal = await page.inputValue('.source-input');
    await page.fill('.source-input', `${srcVal.trimEnd()}\n\n回滚测试标记\n`);
    await sleep(1300);
    assert(readChapter().includes('回滚测试标记'), '回滚前修改应已落盘');
    await page.click('.mode-switch .seg-btn:nth-child(1)');
    await page.waitForSelector('.ProseMirror', { state: 'visible' });

    await page.click('.writer-top button[title="版本快照"]');
    await page.waitForSelector('.snap-item');
    assert((await page.locator('.snap-item').count()) >= 1, '快照列表应至少有 1 条');
    await page.click('.snap-item');
    await page.waitForSelector('.preview-content');
    await page.click('.snap-preview .btn-primary');
    await page.waitForSelector('.modal:has-text("确认回滚")');
    assert.strictEqual(await page.locator('.modal').count(), 2, '快照弹窗上应叠加确认弹窗');
    await page.keyboard.press('Escape');
    await waitFor(async () => (await page.locator('.modal').count()) === 1);
    assert.strictEqual(await page.locator('.modal:has-text("版本快照")').count(), 1, 'Esc 只应关闭最上层的确认弹窗');
    await page.click('.snap-preview .btn-primary');
    await page.waitForSelector('.modal:has-text("确认回滚")');
    await page.click('button:has-text("确认回滚")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await sleep(700);
    assert(!(await page.textContent('.ProseMirror')).includes('回滚测试标记'), '回滚后不应保留回滚测试标记');
    assert(readChapter().includes('第一段测试文字'), '回滚后应恢复快照中的正文');
    log('8. 快照预览与回滚成功');

    // 全书检索替换
    await page.click('.writer-top button[aria-label="全书检索与替换"]');
    await page.waitForSelector('.modal:has-text("全书检索与替换")');
    await page.fill('.replace-inputs input >> nth=0', '测试');
    await page.click('button:has-text("预览命中")');
    await page.waitForSelector('.match-row');
    assert((await page.locator('.match-row').count()) >= 1);
    await page.fill('.replace-inputs input >> nth=1', '验证');
    await page.click('button:has-text("确认替换")');
    await page.waitForSelector('.done-box');
    const doneText = await page.textContent('.done-box');
    assert(/已替换\s*[1-9]/.test(doneText), `替换结果异常：${doneText}`);
    await page.click('.modal-foot .btn:has-text("关闭")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await sleep(700);
    assert(!(await page.textContent('.ProseMirror')).includes('测试文字'), '替换后不应残留查找词');
    assert((await page.textContent('.ProseMirror')).includes('验证文字'), '替换后应出现替换词');
    log('9. 全书检索预览与替换成功');

    // 设定卡片
    await page.click('.aux-panel button:has-text("新建设定卡片")');
    await page.waitForSelector('.edit-form');
    await page.fill('.edit-form input[placeholder="例如：沈青梧"]', '沈青梧');
    await page.fill('.field-row .field-key', '身份');
    await page.fill('.field-row .field-value', '药铺学徒');
    await page.click('.edit-form button:has-text("保存卡片")');
    await page.waitForSelector('.setting-card');
    assert.strictEqual(await page.textContent('.setting-card .card-title'), '沈青梧');

    // 灵感碎片
    await page.click('.aux-tab:has-text("灵感")');
    await page.fill('.insp-textarea', '灵感句：雨夜旧码头有人提着灯。');
    await page.click('button:has-text("收进碎片池")');
    await page.waitForSelector('.insp-card');
    await page.click('.insp-card button[title="插入到当前章节末尾"]');
    await sleep(1200);
    assert((await page.textContent('.ProseMirror')).includes('灵感句：雨夜旧码头有人提着灯。'), '灵感未插入正文');
    assert(readChapter().includes('灵感句：雨夜旧码头有人提着灯。'), '灵感插入后未自动保存');
    log('10. 设定卡片与灵感碎片（含插入正文）正常');

    // 拖入 txt 文件导入为章节
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(['拖入章节第一行\n拖入章节第二行\n'], '拖入测试.txt', { type: 'text/plain' }));
      const el = document.querySelector('.writer');
      el.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
      el.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
      el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    });
    await sleep(1600);
    assert.strictEqual(await page.locator('.chapter-row').count(), 4, '拖入 txt 后应新增一章');
    assert((await page.textContent('.ProseMirror')).includes('拖入章节第一行'), '拖入导入的章节未成为当前章');
    log('11. 外部 txt 拖入自动生成章节');

    // 删除当前章 → 回收站 → 恢复
    const activeRowCount = await page.locator('.chapter-row').count();
    await page.locator('.chapter-row.active').click({ button: 'right' });
    await page.waitForSelector('.context-menu');
    await page.click('.context-menu .menu-item:has-text("删除本章")');
    await sleep(700);
    assert.strictEqual(await page.locator('.chapter-row').count(), activeRowCount - 1, '删除章节后目录应减少一行');
    await page.click('.trash-entry');
    await page.waitForSelector('.trash-item');
    await page.click('.trash-item .btn:has-text("恢复")');
    await sleep(800);
    assert((await page.locator('.trash-item').count()) === 0, '恢复后回收站应为空');
    await page.click('.side-title .back-btn');
    await sleep(400);
    assert.strictEqual(await page.locator('.chapter-row').count(), activeRowCount, '恢复后目录章节数应还原');
    await sleep(400);
    log('12. 本书回收站：删除章节 → 恢复成功');

    // 主题切换（默认炉火 → 暖纸 → 玄墨）
    assert.strictEqual(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'ember', '默认主题应为暖色炉火');
    await page.screenshot({ path: path.join(E2E_DIR, '03-writer-ember.png') });
    await page.click('.writer-top button[aria-label="设置"]');
    await page.waitForSelector('.modal:has-text("设置")');
    assert.strictEqual(await page.locator('.theme-card').count(), 4, '设置中应提供四套主题');
    await page.click('.theme-card:has-text("暖纸")');
    await page.click('.modal-foot .btn-primary:has-text("保存设置")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await sleep(400);
    assert.strictEqual(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'parchment');
    await page.screenshot({ path: path.join(E2E_DIR, '03b-writer-parchment.png') });
    await page.click('.writer-top button[aria-label="设置"]');
    await page.waitForSelector('.modal:has-text("设置")');
    await page.click('.theme-card:has-text("玄墨")');
    await page.click('.modal-foot .btn-primary:has-text("保存设置")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await sleep(400);
    assert.strictEqual(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'ink');
    log('13. 暖色主题默认生效，四主题切换并持久化');

    // 专注模式：隐藏顶栏与两侧栏；焦点在 ProseMirror 正文里时 Esc 也必须能退出
    const isFullScreen = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    await page.click('.top-center button:has-text("专注")');
    await sleep(600);
    assert(await page.locator('.writer.is-focus').count() === 1, '专注模式应给写作页加上 is-focus');
    assert.strictEqual(await page.locator('.writer-top').count(), 0, '专注模式应隐藏顶栏');
    assert(await page.locator('.focus-exit').isVisible(), '专注模式应提供退出按钮');
    await waitFor(async () => (await isFullScreen()) === true, 5000);
    await page.click('.pm-editor');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.writer-top');
    await sleep(500);
    assert.strictEqual(await page.locator('.writer.is-focus').count(), 0, '正文内按 Esc 应退出专注模式');
    await waitFor(async () => (await isFullScreen()) === false, 5000);

    // 快捷键进入专注（焦点仍在正文），Esc 同样退出
    await page.click('.pm-editor');
    await page.keyboard.press('Control+Alt+F');
    await page.waitForSelector('.writer.is-focus');
    await waitFor(async () => (await isFullScreen()) === true, 5000);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.writer-top');
    await sleep(400);
    assert.strictEqual(await page.locator('.writer.is-focus').count(), 0, '快捷键进入专注后正文内按 Esc 应退出');
    await waitFor(async () => (await isFullScreen()) === false, 5000);
    log('13b. 专注模式（正文内 Esc / 快捷键进入）与原生全屏退出正常');

    // 返回书架
    await page.click('.writer-top button[aria-label="返回书架"]');
    await waitShelf(page);
    await page.waitForSelector('.book-card');
    const cardTitle = await page.textContent('.book-card .card-title');
    assert.strictEqual(cardTitle.trim(), '未命名书稿');
    await page.screenshot({ path: path.join(E2E_DIR, '04-shelf-one-book.png') });
    log('14. 返回书架，书稿卡片显示「未命名书稿」');

    // 右键备份（stub 保存对话框）
    const backupPath = path.join(E2E_DIR, 'backup-test.zip');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, backupPath);
    await page.locator('.book-card').first().click({ button: 'right' });
    await page.waitForSelector('.context-menu');
    await page.click('.context-menu .menu-item:has-text("备份")');
    await waitFor(() => fs.existsSync(backupPath) && fs.statSync(backupPath).size > 0);
    assert(fs.readFileSync(backupPath).subarray(0, 2).toString() === 'PK', '备份应为 ZIP 文件');
    log('15. 右键备份生成 ZIP 成功');

    // 归档 → 归档区 → 恢复
    await page.locator('.book-card').first().click({ button: 'right' });
    await page.waitForSelector('.context-menu');
    await page.click('.context-menu .menu-item:has-text("归档到归档区")');
    await sleep(600);
    await page.waitForSelector('.empty-state');
    assert.strictEqual(await page.locator('.book-card').count(), 0, '归档后书架不应显示该书');
    await page.click('.archive-btn');
    await page.waitForSelector('.book-card');
    // 归档区里恢复
    await page.locator('.book-card').first().click({ button: 'right' });
    await page.waitForSelector('.context-menu');
    await page.click('.context-menu .menu-item:has-text("从归档恢复")');
    await sleep(600);
    await page.waitForSelector('.empty-state');
    await page.click('.archive-btn');
    await page.waitForSelector('.book-card');
    log('16. 归档区：归档 → 恢复成功');

    // 关闭并重启，验证持久化
    await app.close();
    await sleep(500);
    ({ app, page } = await launchApp());
    await waitShelf(page);
    await page.waitForSelector('.book-card');
    assert.strictEqual((await page.textContent('.book-card .card-title')).trim(), '未命名书稿');
    await page.click('.resume-chip');
    await waitWriter(page);
    await sleep(500);
    // V1.4.0：重新打开书稿时回到上次停留的章节（关窗前停留在「拖入测试」）
    const activeChapterText = await page.textContent('.chapter-row.active');
    assert(activeChapterText.includes('拖入测试'), `重启后应回到上次章节，实际为：${activeChapterText}`);
    const bodyText = await page.textContent('.ProseMirror');
    assert(bodyText.includes('拖入章节第一行'), '重启后正文应保留上次章节内容');
    assert.strictEqual(await page.locator('.setting-card').count(), 1, '设定卡片应持久化');
    log('17. 重启后书稿、正文、上次章节与设定卡片均持久化');

    // V1.5.0 章纲：每章独立大纲（独立 Markdown，不入库、不混正文）
    const OUTLINE_MARK = '章纲独有标记-青灯渡口';
    await page.click('.mode-switch .seg-btn:has-text("章纲")');
    await page.waitForSelector('.outline-input');
    await page.fill('.outline-input', `【人物】沈青梧\n\n${OUTLINE_MARK}：主角夜渡青灯渡，得残卷一册。\n`);
    await waitFor(async () => {
      const el = await page.locator('.outline-input').count();
      if (!el) return false;
      const text = await page.textContent('.save-state').catch(() => '');
      return (text || '').includes('已保存');
    }, 8000);
    assert.strictEqual((await page.textContent('.outline-view .outline-badge')).trim(), '本章章纲');
    const outlineFiles = [];
    const walkOutlines = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entry.name);
        if (entry.isDirectory()) walkOutlines(abs);
        else if (abs.includes(`${path.sep}05_章纲${path.sep}`) && abs.endsWith('.md')) outlineFiles.push(abs);
      }
    };
    walkOutlines(BOOKS_DIR);
    assert(outlineFiles.some((f) => fs.readFileSync(f, 'utf8').includes(OUTLINE_MARK)), '章纲应写入 05_章纲 下的独立 Markdown');
    let sqliteHasMarker = false;
    const walkSqlite = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entry.name);
        if (entry.isDirectory()) walkSqlite(abs);
        else if (entry.name === 'book.sqlite' && fs.readFileSync(abs).includes(Buffer.from(OUTLINE_MARK, 'utf8'))) sqliteHasMarker = true;
      }
    };
    walkSqlite(BOOKS_DIR);
    assert.strictEqual(sqliteHasMarker, false, '章纲正文不得进入 book.sqlite');
    assert.strictEqual(await page.locator('.chapter-row.active .row-outline-mark').count(), 1, '侧栏当前章应显示已写章纲标记');
    // 切到别的章再切回：章纲内容保留
    await page.locator('.chapter-row:not(.active)').first().click();
    await sleep(500);
    await page.locator('.chapter-row:has-text("拖入测试")').first().click();
    await sleep(800);
    await page.waitForSelector('.outline-input');
    assert((await page.inputValue('.outline-input')).includes(OUTLINE_MARK), '切章再切回后章纲内容应保留');
    await page.screenshot({ path: path.join(E2E_DIR, '05b-outline-mode.png') });
    log('17b. 章纲视图：独立 Markdown、入库校验、侧栏标记与切章保留均通过');

    // 导出大纲（章纲合并）：整书 Markdown
    const outlineExportPath = path.join(E2E_DIR, 'export-outline.md');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, outlineExportPath);
    await page.click('.writer-top button[aria-label="导出书稿与章纲"]');
    await page.waitForSelector('.modal .content-choice[data-content="outline"]');
    await page.click('.modal .content-choice[data-content="outline"]');
    await page.click('.modal .choice-card:has-text("整书")');
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(outlineExportPath) && fs.statSync(outlineExportPath).size > 0);
    const outlineExported = fs.readFileSync(outlineExportPath, 'utf8');
    assert(outlineExported.includes('# 未命名书稿 · 大纲'), '大纲导出应带文首标题');
    assert(outlineExported.includes('### '), '大纲导出应包含章级标题');
    assert(outlineExported.includes(OUTLINE_MARK), '大纲导出应包含章纲内容');
    log('17c. 章纲合并导出整书 Markdown 大纲成功');

    // 导出（stub 保存对话框）：整书 Markdown、按章 TXT、整书 EPUB
    const exportPath = path.join(E2E_DIR, 'export-book.md');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, exportPath);
    await page.click('.writer-top button[aria-label="导出书稿与章纲"]');
    await page.waitForSelector('.modal:has-text("导出书稿")');
    await page.click('.choice-card:has-text("整书")');
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(exportPath) && fs.statSync(exportPath).size > 0);
    const exported = fs.readFileSync(exportPath, 'utf8');
    assert(exported.includes('第一段验证文字'), '导出合并内容缺少第一章正文');
    assert(exported.includes('拖入章节第一行'), '导出合并内容缺少导入章节正文');
    assert(exported.includes('# 第1卷 风起'), '导出内容应包含卷序号与卷名');
    assert(exported.includes('## 第1章'), '导出内容应包含章节序号与标题');
    log('18. 导出整书 Markdown 成功（保留卷名与章节序号）');

    // 按章导出 TXT：清空后只选第一章
    const chapterTxtPath = path.join(E2E_DIR, 'export-chapter.txt');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, chapterTxtPath);
    await page.click('.writer-top button[aria-label="导出书稿与章纲"]');
    await page.waitForSelector('.modal:has-text("导出书稿")');
    await page.click('.modal .choice-card:has-text("按章")');
    await page.waitForSelector('.modal .picker');
    await page.click('.modal .picker-quick button:has-text("清空")');
    await page.locator('.modal .chapter-pick input').first().check();
    await page.click('.modal .choice-card:has-text("纯文本")');
    await page.screenshot({ path: path.join(E2E_DIR, '06-export-chapter.png') });
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(chapterTxtPath) && fs.statSync(chapterTxtPath).size > 0);
    const chapterTxt = fs.readFileSync(chapterTxtPath, 'utf8');
    assert(chapterTxt.includes('第1章'), '按章导出 TXT 应包含章节序号');
    assert(chapterTxt.includes('第一段验证文字'), '按章导出 TXT 应包含所选章节正文');
    assert(!chapterTxt.includes('拖入章节第一行'), '按章导出 TXT 不应包含未勾选章节');
    log('19. 按章勾选导出 TXT 成功（仅包含所选章）');

    // 整书 EPUB
    const epubPath = path.join(E2E_DIR, 'export-book.epub');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, epubPath);
    await page.click('.writer-top button[aria-label="导出书稿与章纲"]');
    await page.waitForSelector('.modal:has-text("导出书稿")');
    await page.click('.modal .choice-card:has-text("按卷")');
    await page.waitForSelector('.modal .picker .pick-row');
    assert.strictEqual(await page.locator('.modal .picker .pick-row').count(), 3, '按卷导出应列出全部 3 卷供勾选');
    await page.screenshot({ path: path.join(E2E_DIR, '07-export-volume.png') });
    await page.click('.modal .choice-card:has-text("整书")');
    await page.click('.modal .choice-card:has-text("EPUB")');
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(epubPath) && fs.statSync(epubPath).size > 0);
    const epubZip = new AdmZip(epubPath);
    const epubNames = epubZip.getEntries().map((e) => e.entryName);
    assert(epubNames[0] === 'mimetype' && epubNames.includes('OEBPS/content.opf') && epubNames.includes('OEBPS/nav.xhtml'), `EPUB 结构异常：${epubNames.join(', ')}`);
    assert(epubZip.readAsText('OEBPS/content.opf').includes('<dc:title>未命名书稿</dc:title>'));
    assert(epubZip.readAsText('OEBPS/nav.xhtml').includes('第1卷 风起'));
    log('20. 导出整书 EPUB 成功（mimetype 首项、OPF 与目录齐全）');

    // 数据迁移：导出完整 ZIP → 同包导入安全跳过已有书稿
    await page.click('.writer-top button[aria-label="返回书架"]');
    await waitShelf(page);
    await page.waitForSelector('.book-card');
    const fullDataPath = path.join(E2E_DIR, 'full-data.zip');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, fullDataPath);
    await page.click('.shelf-top button:has-text("数据迁移")');
    await page.waitForSelector('.modal:has-text("数据迁移")');
    await page.click('.dt-block button:has-text("导出完整数据")');
    await waitFor(() => fs.existsSync(fullDataPath) && fs.statSync(fullDataPath).size > 0);
    const dataZip = new AdmZip(fullDataPath);
    const dataNames = dataZip.getEntries().map((e) => e.entryName);
    assert(dataNames.includes('manifest.json') && dataNames.includes('settings.json'), '完整数据包缺少 manifest/settings');
    const dataManifest = JSON.parse(dataZip.readAsText('manifest.json'));
    assert.strictEqual(dataManifest.kind, 'wenhuo-full-backup');
    assert.strictEqual(dataManifest.books.length, 1, '完整数据包应包含当前 1 本书稿');
    assert(dataNames.some((n) => n.includes('01_正文/') && n.endsWith('.md')), '完整数据包应包含正文 Markdown');
    assert(dataNames.some((n) => n.includes('05_章纲/') && n.endsWith('.md')), '完整数据包应包含章纲 Markdown');
    await page.waitForSelector('.dt-success');
    await page.screenshot({ path: path.join(E2E_DIR, '08-data-transfer.png') });

    await app.evaluate(({ dialog }, p) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] });
    }, fullDataPath);
    await page.click('.dt-block button:has-text("从 ZIP 数据包导入")');
    await waitFor(async () => {
      if (!(await page.locator('.dt-success').count())) return false;
      return (await page.textContent('.dt-success')).includes('导入完成');
    });
    const importMsg = await page.textContent('.dt-success');
    assert(importMsg.includes('导入 0 本') && importMsg.includes('跳过 1 本'), `完整数据导入统计异常：${importMsg}`);
    assert(importMsg.includes('已存在同编号书稿'), `完整数据导入应说明跳过原因：${importMsg}`);
    await page.click('.modal-foot .btn-primary');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    log('21. 数据迁移：导出完整 ZIP，导入同包时安全跳过已有书稿');

    await page.screenshot({ path: path.join(E2E_DIR, '05-writer-after-relaunch.png') });
    await app.close();

    if (pageErrors.length) {
      console.error('[e2e] 页面错误：\n' + pageErrors.join('\n'));
      process.exitCode = 1;
    } else {
      log('ALL PASSED （0 页面错误）');
    }
  } catch (err) {
    console.error('[e2e] FAILED:', err);
    if (pageErrors.length) console.error('[e2e] 页面错误汇总：\n' + pageErrors.join('\n'));
    try {
      if (page) await page.screenshot({ path: path.join(E2E_DIR, 'failure.png') }).catch(() => {});
    } catch (_) {}
    try {
      if (app) await app.close();
    } catch (_) {}
    process.exitCode = 1;
  }
})();