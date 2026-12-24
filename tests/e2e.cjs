/**
 * Electron 端到端冒烟测试：书架 → 开新书 → 写作/自动保存 → 源码 → 状态不锁 → 快照回滚
 * → 检索替换 → 设定/灵感 → 拖入导入 → 回收站 → 主题 → 归档恢复 → 备份 → 重启持久化 → 导出 → 章纲/大纲导出 → 设定卡片体系与关系图谱 → AI 书稿模板包 → 重名自动编号与外部删除容错 → 登记编号失配自愈 → 设定跨类型关联与辅助数据 → 四主题写作区高对比文本光标、主题标准形文本指针与占位符可见性 → 写作统计（每日净写字数/写作时长/总字数随增删同步） → V1.16.0 导出中心（整个设定/全部内容 ZIP/Word DOCX/JSON）
 * 运行：node tests/e2e.cjs
 * 服务需求：REQ-001 → REQ-075 关键链路；对应功能：FEAT-045、FEAT-046、FEAT-047、FEAT-048、FEAT-051、FEAT-052、FEAT-053、FEAT-055、FEAT-056、FEAT-057、FEAT-058、FEAT-059、FEAT-060、FEAT-061、FEAT-062（Electron 端到端冒烟，依赖 ADR-0003/0006/0007/0008/0009/0011/0012/0013/0014/0015/0016/0017/0018/0019/0021）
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

function parseRgb(text) {
  const m = String(text || '').match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  return m[1].split(',').map((v) => parseFloat(v)).slice(0, 3);
}
function relativeLuminance(rgb) {
  const c = rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrastRatio(a, b) {
  const x = relativeLuminance(a);
  const y = relativeLuminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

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
  let userDataDir = '';

  try {
    ({ app, page } = await launchApp());
    await waitShelf(page);
    log('1. 启动进入书架');

    const boot = await page.evaluate(() => window.wenhuo.invoke('app:bootstrap'));
    log('userData =', boot.paths.userDataDir);
    userDataDir = boot.paths.userDataDir;
    assert(boot.paths.userDataDir.toLowerCase().startsWith(E2E_DIR.toLowerCase()), `用户数据目录未隔离：${boot.paths.userDataDir}`);
    assert.strictEqual(boot.version, '1.16.0');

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

    // 设定卡片（V1.6.0：大弹窗编辑，默认带类型字段预设）
    await page.click('.aux-panel button:has-text("新建设定卡片")');
    await page.waitForSelector('.modal .edit-form');
    await page.fill('.edit-form input[placeholder="例如：沈青梧"]', '沈青梧');
    await page.fill('.field-row:first-child .field-key', '身份');
    await page.fill('.field-row:first-child .field-value', '药铺学徒');
    await page.click('.modal-foot button:has-text("保存卡片")');
    await page.waitForSelector('.setting-card');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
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

    // ===== V1.6.0 设定卡片升级：自定义类型、固定模板批量导入、字段关联、地点层级与关系图谱 =====
    // 1) 一键 16 境界模板：自动登记「境界」类型并打开 16 张批量模板
    await page.click('.quick-link');
    await page.waitForSelector('.modal .template-workspace');
    const realmTpl = await page.textContent('.template-pre');
    assert(realmTpl.includes('【类型】境界') && realmTpl.includes('【顺序】16'), '16 境界模板应生成 16 张带顺序的卡片骨架');
    assert(realmTpl.includes('中文全角冒号'), '固定模板应严格标注字段分隔符为中文全角冒号');
    await page.screenshot({ path: path.join(E2E_DIR, '05d-card-template.png') });
    const realmLines = [];
    for (let i = 1; i <= 16; i++) {
      if (i > 1) realmLines.push('---');
      realmLines.push('【类型】境界', `【名称】第${i}境测试`, `【顺序】${i}`, '【字段】', `简称：境${i}`, `寿元：${60 + i * 10}`, `简介：第 ${i} 个境界。`);
    }
    await page.fill('.import-textarea', realmLines.join('\n'));
    await waitFor(async () => (await page.locator('.parsed-item').count()) === 16, 6000);
    assert((await page.textContent('.import-feedback')).includes('已解析 16 张卡片'), '批量解析应显示 16 张卡片');
    await page.click('.modal-foot button:has-text("保存 16 张卡片")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await sleep(400);
    assert.strictEqual(await page.locator('.setting-card').count(), 16, '16 境界保存后应按境界类型筛选并显示 16 张');
    assert.strictEqual((await page.textContent('.setting-card:first-child .card-title')).trim(), '第1境测试', '境界卡片应按【顺序】升序排列');
    assert.strictEqual((await page.textContent('.setting-card:first-child .card-order')).trim(), '#1');

    // 2) 固定模板批量导入关联卡片：人物、宗门、三级地点
    await page.click('.aux-panel button:has-text("模板创建")');
    await page.waitForSelector('.modal .template-workspace');
    const batchText = [
      '【类型】人物',
      '【名称】苏晚',
      '【顺序】1',
      '【字段】',
      '身份：青灯宗宗主',
      '所属势力：青灯宗',
      '关系：沈青梧',
      '简介：青灯照夜，剑意清寒。',
      '---',
      '【类型】宗门',
      '【名称】青灯宗',
      '【顺序】1',
      '【字段】',
      '宗主：苏晚',
      '山门所在地：云平山',
      '简介：北境第一宗门。',
      '---',
      '【类型】地点',
      '【名称】木川郡',
      '【顺序】1',
      '【字段】',
      '类型：郡',
      '简介：蜀地北境大郡。',
      '---',
      '【类型】地点',
      '【名称】云平山',
      '【顺序】1',
      '【字段】',
      '上级地点：木川郡',
      '类型：山',
      '简介：木川郡北面的山。',
      '---',
      '【类型】地点',
      '【名称】石鼓镇',
      '【顺序】2',
      '【字段】',
      '上级地点：云平山',
      '类型：镇',
      '简介：云平山脚下的镇子。',
    ].join('\n');
    await page.fill('.import-textarea', batchText);
    await waitFor(async () => (await page.locator('.parsed-item').count()) === 5, 6000);
    assert((await page.textContent('.import-feedback')).includes('已解析 5 张卡片'));
    await page.click('.modal-foot button:has-text("保存 5 张卡片")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await sleep(450);
    assert.strictEqual(await page.locator('.setting-card').count(), 2, '导入 5 张卡片后自动切到首个类型「人物」，应显示沈青梧与苏晚 2 张');
    await page.click('.kind-filter-chip[data-kind="全部"]');
    await sleep(250);
    assert.strictEqual(await page.locator('.setting-card').count(), 22, '全部卡片应为 1 张旧卡 + 16 境界 + 5 张新卡');

    // 3) 类型管理：新增「法器」、删除无人使用的「势力」，保存到 _types.json
    await page.click('.manage-types-chip');
    await page.waitForSelector('.modal .type-manager');
    await page.fill('.add-name', '法器');
    await page.fill('.add-fields', '品阶、持有人、所在地、功能、简介');
    await page.click('.add-type-box button:has-text("添加类型")');
    // 用 evaluate 按值定位删除按钮，避免 input value 属性与实时值差异
    const forceIndex = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.type-row'));
      return rows.findIndex((r) => r.querySelector('input.type-name')?.value === '势力');
    });
    assert(forceIndex >= 0, '类型管理应列出默认类型「势力」');
    await page.locator('.type-row').nth(forceIndex).locator('button[title="删除这个类型"]').click();
    await page.click('.modal-foot button:has-text("保存类型设置")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await sleep(350);
    const bookDir = path.join(BOOKS_DIR, '未命名书稿');
    const typesFile = path.join(bookDir, '02_设定资料', '_types.json');
    const typesJson = JSON.parse(fs.readFileSync(typesFile, 'utf8'));
    const typeNames = typesJson.types.map((t) => t.name);
    assert(typeNames.includes('境界') && typeNames.includes('宗门') && typeNames.includes('法器'), `类型应写入 _types.json：${typeNames.join(',')}`);
    assert(!typeNames.includes('势力'), '删除的「势力」类型不应再出现在 _types.json');
    assert(await page.locator('.kind-filter-chip[data-kind="境界"]').count() === 1, '类型栏应显示「境界」');
    assert(await page.locator('.kind-filter-chip[data-kind="法器"]').count() === 1, '类型栏应显示新增的「法器」');

    // 4) 当前范围的关系图谱：地点层级与跨类型关联
    await page.click('.kind-filter-chip[data-kind="地点"]');
    await sleep(350);
    assert.strictEqual(await page.locator('.setting-card').count(), 3, '地点筛选应显示 3 张地点卡');
    const graphTitle = await page.textContent('.relation-block-title strong');
    assert(graphTitle.includes('地点关系图谱'), `关系图谱标题异常：${graphTitle}`);
    await page.waitForSelector('.relation-block .graph-svg');
    assert(await page.locator('.relation-block .node').count() >= 4, '地点关系图应包含 3 个地点与关联的宗门节点');
    const compactEdges = await page.locator('.relation-block .compact-edge').allTextContents();
    assert(compactEdges.some((t) => t.includes('石鼓镇') && t.includes('上级地点') && t.includes('云平山')), `应显示地点上下级关系：${compactEdges.join(' | ')}`);
    assert(compactEdges.some((t) => t.includes('青灯宗') && t.includes('山门所在地') && t.includes('云平山')), `应显示宗门到地点关联：${compactEdges.join(' | ')}`);

    // 5) 点关联跳到卡片详情，详情内继续点击跳转与返回
    await page.click('.relation-block .compact-edge:has-text("石鼓镇")');
    await page.waitForSelector('.modal .card-detail');
    assert.strictEqual((await page.textContent('.modal-title')).trim(), '云平山');
    const detailText = await page.textContent('.card-detail');
    assert(detailText.includes('包含的下级地点（1）') && detailText.includes('石鼓镇'), '云平山详情应展示下级地点石鼓镇');
    await page.click('.card-detail .relation-row .relation-pill:has-text("木川郡")');
    await waitFor(async () => (await page.textContent('.modal-title')).trim() === '木川郡');
    assert((await page.textContent('.card-detail')).includes('包含的下级地点（1）'), '木川郡详情应展示下级地点云平山');
    await page.click('.card-detail .relation-pill.child:has-text("云平山")');
    await waitFor(async () => (await page.textContent('.modal-title')).trim() === '云平山');
    await page.click('.modal-foot button:has-text("关闭")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);

    // 6) 人物/宗门详情字段可点击跳转 + 返回上一张
    await page.click('.kind-filter-chip[data-kind="宗门"]');
    await sleep(300);
    await page.click('.setting-card:has-text("青灯宗")');
    await page.waitForSelector('.modal .card-detail');
    const sectDetail = await page.textContent('.card-detail');
    assert(sectDetail.includes('宗主') && sectDetail.includes('苏晚') && sectDetail.includes('云平山'), '宗门详情应展示宗主与山门地点');
    await page.click('.card-detail .jump-chip:has-text("苏晚")');
    await waitFor(async () => (await page.textContent('.modal-title')).trim() === '苏晚');
    const personDetail = await page.textContent('.card-detail');
    assert(personDetail.includes('沈青梧') && personDetail.includes('青灯宗'), '苏晚详情应展示关系人与所属势力');
    assert(await page.locator('.card-detail .jump-chip:has-text("青灯宗")').count() >= 1, '所属势力应渲染为可点击跳转芯片');
    await page.click('.card-detail .btn:has-text("返回上一张")');
    await waitFor(async () => (await page.textContent('.modal-title')).trim() === '青灯宗');
    await page.click('.modal-foot button:has-text("关闭")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);

    // 7) 放大关系图谱弹窗
    await page.click('.kind-filter-chip[data-kind="全部"]');
    await sleep(300);
    await page.click('.graph-expand-btn');
    await page.waitForSelector('.modal .graph-modal');
    assert.strictEqual((await page.textContent('.modal-title')).trim(), '关系图谱');
    assert.strictEqual(await page.locator('.graph-modal .node').count(), 6, '全部关系图谱应只绘制 6 张已连线节点，保持清晰不重叠');
    assert.strictEqual(await page.locator('.graph-modal .isolated-chip').count(), 16, '16 张未连线卡片应放入独立可点击区域');
    const edgeItems = await page.locator('.graph-modal .edge-item').allTextContents();
    assert(edgeItems.some((t) => t.includes('苏晚') && t.includes('所属势力') && t.includes('青灯宗')), '图谱明细应显示人物到势力的字段关联');
    assert(edgeItems.some((t) => t.includes('云平山') && t.includes('上级地点') && t.includes('木川郡')), '图谱明细应显示地点上下级关联');
    await waitFor(async () => (await page.locator('.toast').count()) === 0, 8000);
    await page.screenshot({ path: path.join(E2E_DIR, '05e-relation-graph.png') });
    await page.click('.modal-foot button:has-text("关闭图谱")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);

    // 8) 卡片 JSON 写入 order 与字段顺序，供下次打开与迁移使用
    const cardFiles = fs.readdirSync(path.join(bookDir, '02_设定资料')).filter((n) => n.startsWith('card_') && n.endsWith('.json'));
    assert.strictEqual(cardFiles.length, 22, '书稿目录应有 22 个卡片 JSON');
    const parsedCards = cardFiles.map((n) => JSON.parse(fs.readFileSync(path.join(bookDir, '02_设定资料', n), 'utf8')));
    const yunping = parsedCards.find((c) => c.title === '云平山');
    assert(yunping && yunping.fields.find((f) => f.key === '上级地点').value === '木川郡', '云平山 JSON 应保留上级地点字段');
    assert(parsedCards.filter((c) => c.kind === '境界').length === 16 && parsedCards.find((c) => c.title === '第1境测试').order === 1, '境界卡片 JSON 应写入 order');
    log('17d. 设定卡片升级：类型管理、固定模板 16 张批量导入、字段同名关联、地点三级层级、详情跳转与关系图谱正常');

    // 切回暖色炉火主题并截取设定关系图演示图
    await page.click('.writer-top button[aria-label="设置"]');
    await page.waitForSelector('.modal:has-text("设置")');
    await page.click('.theme-card:has-text("炉火")');
    await page.click('.modal-foot .btn-primary:has-text("保存设置")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await sleep(350);
    await page.click('.kind-filter-chip[data-kind="地点"]');
    await sleep(250);
    await page.evaluate(() => {
      const body = document.querySelector('.aux-panel .aux-body');
      if (body) body.scrollTop = body.scrollHeight;
    });
    await sleep(300);
    await waitFor(async () => (await page.locator('.toast').count()) === 0, 8000);
    await page.screenshot({ path: path.join(E2E_DIR, '05c-card-relations.png') });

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

    // ===== V1.7.0 卷纲：每卷独立大纲、侧栏入口/标记、卷名编辑与导出 =====
    const VOLUME_MARK = '卷纲独有标记-青灯渡';
    await page.click('.volume-row:has-text("风起") .row-outline-btn');
    await page.waitForSelector('.volume-outline-view .volume-outline-input');
    assert.strictEqual((await page.textContent('.volume-outline-view .outline-badge')).trim(), '本卷卷纲');
    assert.strictEqual((await page.textContent('.volume-heading .chapter-ordinal')).trim(), '第1卷');
    await page.fill(
      '.volume-outline-view .volume-outline-input',
      `【卷定位】开篇\n\n【主线】${VOLUME_MARK}：沈青梧得残卷，卷入青灯宗旧案。\n`
    );
    await waitFor(async () => {
      const text = await page.textContent('.save-state').catch(() => '');
      return (text || '').includes('已保存');
    }, 8000);
    const volOutlineAbs = path.join(bookDir, '05_章纲', '第01卷', '_卷纲.md');
    assert.ok(fs.existsSync(volOutlineAbs), '卷纲应写入 05_章纲/第01卷/_卷纲.md');
    assert.ok(fs.readFileSync(volOutlineAbs, 'utf8').includes(VOLUME_MARK), '卷纲文件应包含输入内容');
    assert.ok(!fs.readFileSync(path.join(bookDir, '.meta', 'book.sqlite')).toString('latin1').includes(VOLUME_MARK), '卷纲正文不得进入 book.sqlite');
    assert.strictEqual(await page.locator('.volume-row.outline-active .row-outline-btn.has-outline').count(), 1, '当前卷行应高亮并显示已写卷纲标记');
    // 卷纲视图内直接改卷名，再改回原名（后续正文导出断言依赖原名「风起」）
    await page.fill('.volume-heading .chapter-title-input', '风起改名验证');
    await page.press('.volume-heading .chapter-title-input', 'Enter');
    await waitFor(async () => (await page.locator('.volume-row:has-text("风起改名验证")').count()) === 1, 6000);
    await page.fill('.volume-heading .chapter-title-input', '风起');
    await page.press('.volume-heading .chapter-title-input', 'Enter');
    await waitFor(async () => (await page.locator('.volume-row:has-text("风起")').count()) === 1, 6000);
    await waitFor(async () => (await page.locator('.toast').count()) === 0, 8000);
    await page.screenshot({ path: path.join(E2E_DIR, '05f-volume-outline.png') });
    // 点当前章退出卷纲并保留内容；再点顶部「卷纲」重新进入
    await page.locator('.chapter-row.active').first().click();
    await sleep(500);
    assert.strictEqual(await page.locator('.volume-outline-view .volume-outline-input').isVisible(), false, '点击章节应退出卷纲视图');
    await page.click('.mode-switch .seg-volume-outline');
    await page.waitForSelector('.volume-outline-view .volume-outline-input');
    assert((await page.inputValue('.volume-outline-view .volume-outline-input')).includes(VOLUME_MARK), '切出再进入卷纲内容应保留');
    // 导出大纲（整书 MD）：卷纲排在章纲之前并一起输出
    const volumeOutlineExportPath = path.join(E2E_DIR, 'export-outline-volume.md');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, volumeOutlineExportPath);
    await page.click('.writer-top button[aria-label="导出书稿与章纲"]');
    await page.waitForSelector('.modal .content-choice[data-content="outline"]');
    await page.click('.modal .content-choice[data-content="outline"]');
    await page.click('.modal .choice-card:has-text("按卷")');
    await page.waitForSelector('.modal .pick-outline-meta');
    assert((await page.textContent('.modal .pick-row:has-text("风起") .pick-outline-meta')).includes('卷纲'), '按卷大纲选择器应显示卷纲状态');
    await page.click('.modal .choice-card:has-text("整书")');
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(volumeOutlineExportPath) && fs.statSync(volumeOutlineExportPath).size > 0);
    const volOutlineExported = fs.readFileSync(volumeOutlineExportPath, 'utf8');
    assert(volOutlineExported.includes('### 卷纲'), '整书大纲导出应包含卷纲标题');
    assert(volOutlineExported.includes(VOLUME_MARK), '整书大纲导出应包含卷纲正文');
    assert(volOutlineExported.includes(OUTLINE_MARK), '整书大纲导出应仍包含章纲正文');
    const volHeadingAt = volOutlineExported.indexOf('### 卷纲');
    const firstChapterAt = volOutlineExported.indexOf('### 第', volHeadingAt + 1);
    assert(volHeadingAt >= 0 && firstChapterAt > volHeadingAt, '卷纲应排在章纲之前');
    log('17e. 卷纲升级：独立 _卷纲.md、侧栏入口与已写标记、卷名编辑、切章保留与整书大纲合并导出均通过');

    // ===== V1.8.0 写作台顺手度：命令面板、排版速调、快捷键帮助、章纲/卷纲模板复制粘贴 =====
    // 1) 卷纲模板复制 → 改写剪贴板 → 粘贴回到卷纲并自动保存
    await page.click('[data-testid="copy-volume-outline-template"]');
    await waitFor(async () => {
      const clip = await app.evaluate(({ clipboard }) => clipboard.readText());
      return clip.includes('卷纲') && clip.includes('【主线】') && clip.includes('第1卷');
    }, 6000);
    const volTemplateClip = await app.evaluate(({ clipboard }) => clipboard.readText());
    assert(volTemplateClip.includes('【人物走向】') && volTemplateClip.includes('【卷末收束】'), '复制的卷纲模板应包含全部六段小标题');
    await app.evaluate(({ clipboard }) => clipboard.writeText('【主线】AI 补全卷纲标记-青灯旧案'));
    await page.click('[data-testid="paste-volume-outline"]');
    await waitFor(async () => {
      const val = await page.inputValue('.volume-outline-view .volume-outline-input');
      return val.includes('AI 补全卷纲标记-青灯旧案') && val.includes(VOLUME_MARK);
    }, 6000);
    await waitFor(async () => {
      const text = await page.textContent('.save-state').catch(() => '');
      return (text || '').includes('已保存');
    }, 8000);
    assert(fs.readFileSync(volOutlineAbs, 'utf8').includes('AI 补全卷纲标记-青灯旧案'), '粘贴进卷纲的内容应自动保存到 _卷纲.md');
    // 2) 章纲模板复制（切到章纲视图）
    await page.click('.mode-switch .seg-btn:has-text("章纲")');
    await page.waitForSelector('.outline-view .outline-input');
    await page.click('[data-testid="copy-chapter-outline-template"]');
    await waitFor(async () => {
      const clip = await app.evaluate(({ clipboard }) => clipboard.readText());
      return clip.includes('章纲') && clip.includes('【人物】') && clip.includes('【伏笔】');
    }, 6000);
    // 3) Ctrl+K 命令面板：搜索并跳转、Esc 关闭、再打开并切换视图
    await page.keyboard.press('Control+K');
    await page.waitForSelector('.palette-panel');
    await page.fill('.palette-input', '卷纲');
    await sleep(200);
    assert((await page.locator('.palette-item').count()) > 0, '命令面板搜索「卷纲」应出现匹配项');
    await page.screenshot({ path: path.join(E2E_DIR, '05g-command-palette.png') });
    await page.keyboard.press('Escape');
    await waitFor(async () => (await page.locator('.palette-panel').count()) === 0);
    await page.click('[data-testid="open-command"]');
    await page.waitForSelector('.palette-panel');
    await page.fill('.palette-input', '轻预览');
    await page.waitForSelector('.palette-item:has-text("切换：轻预览")');
    await page.keyboard.press('Enter');
    await waitFor(async () => (await page.locator('.palette-panel').count()) === 0);
    await page.waitForSelector('.editor-paper.preview .pm-host');
    // 4) Aa 排版速调：字号即时生效并可恢复默认，Esc 关闭浮层
    await page.click('[data-testid="open-quick-style"]');
    await page.waitForSelector('.quick-style');
    const fontBefore = (await page.textContent('.quick-style [data-testid="quick-font-size"]')).trim();
    await page.click('.quick-style button[title="增大字号"]');
    await sleep(350);
    const fontAfter = (await page.textContent('.quick-style [data-testid="quick-font-size"]')).trim();
    assert(parseInt(fontAfter, 10) === parseInt(fontBefore, 10) + 1, 'Aa 浮层点 A+ 后字号应 +1');
    await page.screenshot({ path: path.join(E2E_DIR, '05h-quick-style.png') });
    await page.click('.quick-style .qs-reset');
    await sleep(350);
    assert.strictEqual((await page.textContent('.quick-style [data-testid="quick-font-size"]')).trim(), '19 px', '恢复默认应回到 19px');
    await page.keyboard.press('Escape');
    await waitFor(async () => (await page.locator('.quick-style').count()) === 0);
    // 5) F1 快捷键与写作小贴士
    await page.keyboard.press('F1');
    await page.waitForSelector('.modal:has-text("快捷键与写作小贴士")');
    const helpText = await page.textContent('.modal');
    assert(helpText.includes('Ctrl') && helpText.includes('F1'), '快捷键帮助应列出当前快捷键');
    await page.click('.modal-foot .btn-primary:has-text("知道了")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    await waitFor(async () => (await page.locator('.toast').count()) === 0, 8000);
    log('17f. V1.8.0 写作台顺手度：Ctrl+K 命令面板、Aa 排版速调、F1 快捷键帮助与章纲/卷纲模板复制粘贴均通过');

    // ===== V1.9.0 流畅度与写作手感：今日进度、节流落盘回填索引、当前章退出章纲、章纲内插入正文自动回预览 =====
    await page.waitForSelector('.editor-status .daily-goal');
    const readToday = async () => {
      const raw = (await page.textContent('.daily-goal')) || '';
      const m = raw.replace(/,/g, '').match(/今日\s*([+-]?\d+)/);
      return { raw, value: m ? Number(m[1]) : 0 };
    };
    const beforeDaily = await readToday();
    assert(beforeDaily.raw.includes('/ 2,000'), `底栏应显示默认每日目标 2,000，实际：${beforeDaily.raw}`);
    const flowMark = '流畅度验证今日新增';
    const bodyHas = (mark) =>
      walk(BOOKS_DIR).some(
        (f) => f.endsWith('.md') && !f.includes(`${path.sep}05_章纲${path.sep}`) && fs.readFileSync(f, 'utf8').includes(mark)
      );
    await page.click('.ProseMirror');
    await page.keyboard.press('Control+End');
    await page.keyboard.type(flowMark);
    await waitFor(async () => {
      const state = (await page.textContent('.save-state').catch(() => '')) || '';
      return state.includes('已保存') && bodyHas(flowMark);
    }, 8000);
    const afterDaily = await readToday();
    assert(afterDaily.value > beforeDaily.value, `今日字数应从 ${beforeDaily.value} 增长，实际 ${afterDaily.value}`);
    const statsAfterFlow = await page.evaluate(() => window.wenhuo.invoke('stats:get'));
    assert(statsAfterFlow.todayWords >= afterDaily.value, '主进程写作统计的今日净写字数应与底栏一致');
    assert(
      (await page.evaluate(() => window.localStorage.getItem('wenhuo:daily-words'))) === null,
      'V1.15.0 起旧 localStorage 今日进度应迁移并清理，不再作为事实源'
    );
    // 保存后章节索引字数与底栏当前章字数一致（验证停止每键回写后，落盘时仍会回填侧栏）
    const activeWords = (await page.textContent('.chapter-row.active .row-words').catch(() => '')) || '';
    const footerWords = (await page.evaluate(() => document.querySelector('.word-stats')?.textContent || '')) || '';
    const footerFirstNum = Number(footerWords.replace(/,/g, '').match(/本章\s*(\d+)/)?.[1] || 0);
    assert(Number(activeWords.trim()) === footerFirstNum, `侧栏当前章字数 ${activeWords} 应与底栏本章 ${footerFirstNum} 一致`);
    // 1) 在章纲视图点当前章行：应回到正文预览
    await page.click('.mode-switch .seg-btn:has-text("章纲")');
    await page.waitForSelector('.outline-view [aria-label="本章章纲编辑器"]');
    await page.click('.chapter-row.active');
    await page.waitForSelector('.editor-paper.preview .pm-host');
    await sleep(250);
    assert.strictEqual(await page.locator('[aria-label="本章章纲编辑器"]').isVisible(), false, '章纲视图点当前章行后应回到正文预览');
    // 2) 章纲视图点灵感「插入正文」：应切回预览并把内容插入可见正文、自动保存
    await page.click('.mode-switch .seg-btn:has-text("章纲")');
    await page.waitForSelector('.outline-view [aria-label="本章章纲编辑器"]');
    await page.click('.aux-tab:has-text("灵感")');
    await page.waitForSelector('.insp-card button[title="插入到当前章节末尾"]');
    await page.locator('.insp-card button[title="插入到当前章节末尾"]').first().click();
    await waitFor(async () => {
      const visible = await page.locator('.editor-paper.preview .pm-host').isVisible().catch(() => false);
      const outlineVisible = await page.locator('[aria-label="本章章纲编辑器"]').isVisible().catch(() => false);
      return visible && !outlineVisible;
    }, 8000);
    await waitFor(async () => {
      const state = (await page.textContent('.save-state').catch(() => '')) || '';
      return state.includes('已保存') && bodyHas('灵感句');
    }, 8000);
    await waitFor(async () => (await page.locator('.toast').count()) === 0, 8000);
    log('17g. V1.9.0 流畅度与写作手感：今日目标进度、节流落盘索引一致、当前章退出章纲与章纲内插入正文回预览均通过');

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

    // ===== V1.16.0 导出中心：整个设定（面板直达）、类型筛选 JSON、全部内容 ZIP、Word DOCX =====
    await page.click('.aux-tab:has-text("设定")');
    await page.waitForSelector('.export-settings-btn');
    await page.click('.export-settings-btn');
    await page.waitForSelector('.modal:has-text("导出整个设定")');
    await page.waitForSelector('.modal .settings-type-row');
    const settingsTypeCount = await page.locator('.modal .settings-type-row').count();
    assert(settingsTypeCount >= 2, `设定导出应列出至少 2 个类型，实际 ${settingsTypeCount}`);
    assert.strictEqual(
      await page.locator('.modal .content-choice[data-content="settings"].active').count(),
      1,
      '设定面板的导出按钮应直达「整个设定」导出'
    );
    await page.screenshot({ path: path.join(E2E_DIR, '06b-export-settings.png') });
    const settingsMdPath = path.join(E2E_DIR, 'export-settings.md');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, settingsMdPath);
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(settingsMdPath) && fs.statSync(settingsMdPath).size > 0);
    const settingsMdOut = fs.readFileSync(settingsMdPath, 'utf8');
    assert(settingsMdOut.includes('# 未命名书稿 · 设定资料'), '整个设定 Markdown 缺少标头');
    assert(settingsMdOut.includes('## 人物') && settingsMdOut.includes('沈青梧'), '整个设定 Markdown 缺少人物卡片');
    assert(settingsMdOut.includes('## 宗门') && settingsMdOut.includes('青灯宗'), '整个设定 Markdown 缺少宗门卡片');
    assert(!settingsMdOut.includes('第一段验证文字'), '整个设定导出不应混入正文');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    log('20a. 设定面板「导出」直达整个设定：默认全选类型并导出 Markdown 成功（不混正文）');

    // 整个设定：清空后只选第一个类型，导出 JSON 验证类型筛选与数据完整性
    const settingsJsonPath = path.join(E2E_DIR, 'export-settings-filter.json');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, settingsJsonPath);
    await page.click('.writer-top button[aria-label="导出书稿与章纲"]');
    await page.waitForSelector('.modal:has-text("导出书稿")');
    await page.click('.modal .content-choice[data-content="settings"]');
    await page.waitForSelector('.modal .settings-type-picker .pick-row');
    const firstTypeName = (await page.textContent('.modal .settings-type-row .pick-label')).trim();
    await page.click('.modal .settings-type-picker .picker-quick button:has-text("清空")');
    await page.locator('.modal .settings-type-row input').first().check();
    await page.click('.modal .choice-card[data-format="json"]');
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(settingsJsonPath) && fs.statSync(settingsJsonPath).size > 0);
    const settingsJsonOut = JSON.parse(fs.readFileSync(settingsJsonPath, 'utf8'));
    assert.strictEqual(settingsJsonOut.kind, 'wenhuo-settings-export');
    assert.strictEqual(settingsJsonOut.types.length, 1, '类型筛选后 JSON 应只包含 1 个类型');
    assert.strictEqual(settingsJsonOut.types[0].name, firstTypeName, 'JSON 类型名应与勾选一致');
    assert(settingsJsonOut.cardCount >= 1 && settingsJsonOut.types[0].cards.length >= 1, '筛选类型的卡片不应为空');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    log('20b. 整个设定按类型筛选导出 JSON 成功（只含勾选类型与完整字段）');

    // 全部内容 ZIP：正文 + 大纲 + 设定资料 + 灵感碎片 + 导出说明
    const allZipPath = path.join(E2E_DIR, 'export-all.zip');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, allZipPath);
    await page.click('.writer-top button[aria-label="导出书稿与章纲"]');
    await page.waitForSelector('.modal:has-text("导出书稿")');
    await page.click('.modal .content-choice[data-content="all"]');
    await page.waitForSelector('.modal .all-summary');
    const allSummaryText = await page.textContent('.modal .all-summary');
    assert(allSummaryText.includes('正文') && allSummaryText.includes('大纲') && allSummaryText.includes('设定资料') && allSummaryText.includes('灵感碎片'), '全部内容摘要应列出四部分');
    await page.click('.modal .choice-card:has-text("纯文本")');
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(allZipPath) && fs.statSync(allZipPath).size > 0);
    const allZipOut = new AdmZip(allZipPath);
    const allZipNames = allZipOut.getEntries().map((e) => e.entryName.replace(/\\/g, '/'));
    for (const part of ['正文.txt', '大纲.txt', '设定资料.txt', '灵感碎片.txt', '导出说明.txt']) {
      assert(allZipNames.some((n) => n.endsWith(`/${part}`)), `全部内容 ZIP 缺少 ${part}：${allZipNames.join(', ')}`);
    }
    const allBodyOut = allZipOut.readAsText(allZipNames.find((n) => n.endsWith('/正文.txt')));
    const allOutlineOut = allZipOut.readAsText(allZipNames.find((n) => n.endsWith('/大纲.txt')));
    const allSettingsOut = allZipOut.readAsText(allZipNames.find((n) => n.endsWith('/设定资料.txt')));
    const allInspOut = allZipOut.readAsText(allZipNames.find((n) => n.endsWith('/灵感碎片.txt')));
    assert(allBodyOut.includes('第一段验证文字'), '全部内容 ZIP 正文缺少已写正文');
    assert(allOutlineOut.includes('章纲独有标记-青灯渡口'), '全部内容 ZIP 大纲缺少章纲');
    assert(allSettingsOut.includes('沈青梧') && allSettingsOut.includes('青灯宗'), '全部内容 ZIP 设定资料缺少卡片');
    assert(allInspOut.includes('灵感'), '全部内容 ZIP 灵感碎片缺少内容');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    log('20c. 全部内容导出 ZIP 成功（正文/大纲/设定资料/灵感碎片/说明齐全）');

    // 小说文本类型补充：正文导出 Word DOCX 可打开且保留标题与正文
    const docxPath = path.join(E2E_DIR, 'export-book.docx');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, docxPath);
    await page.click('.writer-top button[aria-label="导出书稿与章纲"]');
    await page.waitForSelector('.modal:has-text("导出书稿")');
    await page.click('.modal .choice-card:has-text("整书")');
    await page.click('.modal .choice-card[data-format="docx"]');
    await page.click('.modal-foot .btn-primary');
    await waitFor(() => fs.existsSync(docxPath) && fs.statSync(docxPath).size > 0);
    const docxOut = new AdmZip(docxPath);
    const docxFileNames = docxOut.getEntries().map((e) => e.entryName);
    assert(docxFileNames.includes('[Content_Types].xml') && docxFileNames.includes('word/document.xml') && docxFileNames.includes('word/styles.xml'), `DOCX 结构异常：${docxFileNames.join(', ')}`);
    const docxXmlOut = docxOut.readAsText('word/document.xml');
    assert(docxXmlOut.includes('第一段验证文字') && docxXmlOut.includes('拖入章节第一行'), 'DOCX 缺少整书正文');
    assert(docxXmlOut.includes('第1卷 风起') && docxXmlOut.includes('w:pStyle w:val="Heading1"'), 'DOCX 应保留卷标题与标题样式');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    log('20d. 正文导出 Word DOCX 成功（保留卷名、章节标题、正文与段落样式）');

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

    // V1.10.0 AI 书稿模板包：导出模板 ZIP → 复制提示词 → 粘贴单文件文本包导入 → 打开导入的书稿
    await page.click('.shelf-top button[data-testid="open-ai-template"]');
    await page.waitForSelector('.modal:has-text("AI 书稿模板")');
    const aiTplZip = path.join(E2E_DIR, 'ai-template.zip');
    await app.evaluate(({ dialog }, p) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, aiTplZip);
    await page.click('[data-testid="ai-export-btn"]');
    await waitFor(() => fs.existsSync(aiTplZip) && fs.statSync(aiTplZip).size > 0);
    await page.waitForSelector('[data-testid="ai-export-result"]');
    const tplZip = new AdmZip(aiTplZip);
    const tplNames = tplZip.getEntries().map((e) => e.entryName.replace(/\\/g, '/'));
    assert.strictEqual(tplNames.length, 9, `AI 模板应恰好含 9 个文件：${tplNames.join(', ')}`);
    assert(tplNames.includes('文火AI书稿模板/wenhuo-book.json'), 'AI 模板缺少 wenhuo-book.json');
    assert(tplNames.includes('文火AI书稿模板/先读我-给AI的完整说明.md'), 'AI 模板缺少说明文档');
    assert(tplNames.includes('文火AI书稿模板/02_设定资料/卡片清单.md'), 'AI 模板缺少设定卡片模板');

    await page.click('[data-testid="ai-copy-prompt-btn"]');
    await waitFor(async () => {
      const clip = await app.evaluate(({ clipboard }) => clipboard.readText());
      return clip.includes('文火 AI 书稿模板') && clip.includes('wenhuo-book.json');
    });

    const aiBookTitle = 'AI模板导入验证书';
    const aiBundle = [
      '```',
      '===WENHUO-FILE: wenhuo-book.json===',
      JSON.stringify({
        kind: 'wenhuo-ai-book-template',
        schemaVersion: 1,
        book: { title: aiBookTitle, status: 'serializing', tags: ['AI导入'] },
        volumes: [
          {
            folderName: '第01卷',
            title: '第一卷 灯下',
            chapters: [{ title: '第一章 AI 导入章', file: '01_正文/第01卷/第0001章.md' }],
          },
        ],
        inspirations: ['导入验证灵感一条。'],
      }),
      '===WENHUO-FILE: 01_正文/第01卷/第0001章.md===',
      'AI 导入正文第一行。',
      '',
      'AI 导入正文第二段。',
      '===WENHUO-FILE: 05_章纲/第01卷/_卷纲.md===',
      '## 主线',
      'AI 导入卷纲。',
      '===WENHUO-FILE: 05_章纲/第01卷/第0001章.md===',
      '## 人物',
      'AI 导入章纲。',
      '===WENHUO-FILE: 02_设定资料/卡片清单.md===',
      '【类型】人物',
      '【名称】导入人物甲',
      '【顺序】1',
      '【字段】',
      '身份：测试人物',
      '简介：用于验证 AI 模板导入。',
      '===WENHUO-FILE: 02_设定资料/_types.json===',
      JSON.stringify({ version: 1, types: [{ name: '人物', fields: ['身份', '简介'], order: 0 }] }),
      '===WENHUO-END===',
      '```',
    ].join('\n');
    await page.click('[data-testid="ai-tab-paste"]');
    await page.fill('[data-testid="ai-paste-input"]', aiBundle);
    await page.click('[data-testid="ai-import-paste-btn"]');
    await page.waitForSelector('[data-testid="ai-import-result"]');
    const aiResultText = await page.textContent('[data-testid="ai-import-result"]');
    assert(aiResultText.includes(aiBookTitle), `导入结果应显示书名：${aiResultText}`);
    assert(aiResultText.includes('1') && aiResultText.includes('张设定卡片') && aiResultText.includes('条灵感'), `导入统计异常：${aiResultText}`);
    await page.screenshot({ path: path.join(E2E_DIR, '09-ai-template.png') });
    const aiChapterFile = path.join(BOOKS_DIR, aiBookTitle, '01_正文', '第01卷', '第0001章.md');
    assert(fs.existsSync(aiChapterFile), '导入后正文文件应真实落盘');
    assert.strictEqual(fs.readFileSync(aiChapterFile, 'utf8'), 'AI 导入正文第一行。\n\nAI 导入正文第二段。');
    assert(fs.existsSync(path.join(BOOKS_DIR, aiBookTitle, '.meta', 'book.sqlite')), '导入书稿应生成局部库');

    await page.click('[data-testid="ai-open-imported-btn"]');
    await waitWriter(page);
    await waitFor(async () => (await page.textContent('.ProseMirror')).includes('AI 导入正文第一行'));
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    log('22. AI 书稿模板包：导出模板 ZIP、复制提示词、粘贴导入并打开书稿全部通过');

    // ===== V1.11.0 重名自动编号 + 外部删除书稿文件夹后的容错 =====
    await page.click('.writer-top button[aria-label="返回书架"]');
    await waitShelf(page);
    await page.waitForSelector('.book-card');

    const createBookWithTitle = async (bookTitle) => {
      await page.click('.shelf-top .btn-primary');
      await page.waitForSelector('.modal:has-text("开新书")');
      await page.fill('.modal input[placeholder="未命名书稿"]', bookTitle);
      await page.click('.modal-foot .btn-primary');
      await waitWriter(page);
      await page.click('.writer-top button[aria-label="返回书架"]');
      await waitShelf(page);
      await page.waitForSelector('.book-card');
    };

    const dupTitle = '重名自动编号验证';
    await createBookWithTitle(dupTitle);
    await createBookWithTitle(dupTitle);
    await createBookWithTitle(dupTitle);
    assert.ok(fs.existsSync(path.join(BOOKS_DIR, dupTitle, '.meta', 'book.sqlite')), '第一本重名书稿应使用原书名文件夹');
    assert.ok(fs.existsSync(path.join(BOOKS_DIR, `${dupTitle}002`, '.meta', 'book.sqlite')), '第二本重名书稿应追加 002');
    assert.ok(fs.existsSync(path.join(BOOKS_DIR, `${dupTitle}003`, '.meta', 'book.sqlite')), '第三本重名书稿应追加 003');
    assert.ok(!fs.existsSync(path.join(BOOKS_DIR, `${dupTitle} (2)`)), '旧式 (2) 后缀不应再出现');
    log('23. 重名自动编号：同名书稿依次落地为原名 / 002 / 003');

    // 外部删除前：通过书稿清单按文件夹路径定位到第一本（同名的三本书稿标题相同，仅文件夹名不同）
    const victimDir = path.join(BOOKS_DIR, dupTitle);
    const beforeDeleteBooks = await page.evaluate(() => window.wenhuo.invoke('books:list'));
    const victimBook = beforeDeleteBooks.find((b) => b.folderPath === victimDir);
    assert(
      victimBook,
      `应能在书架数据中按文件夹路径找到第一本重名书稿：${victimDir} / ${JSON.stringify(beforeDeleteBooks.map((b) => [b.id, b.title, b.folderPath]))}`
    );
    const victimCard = page.locator(`.book-card[data-book-id="${victimBook.id}"]`);
    assert.strictEqual(await victimCard.count(), 1, '外部删除前书架应有对应的书稿卡片');

    // 在资源管理器外部删除第一本的文件夹（模拟软件运行期间外部删除）
    fs.rmSync(victimDir, { recursive: true, force: true });
    assert.ok(!fs.existsSync(victimDir));
    await app.evaluate(({ dialog }) => {
      global.__wenhuoDeleteDialog = null;
      dialog.showMessageBox = async (_win, opts) => {
        global.__wenhuoDeleteDialog = opts;
        return { response: 1 };
      };
    });
    await victimCard.click({ button: 'right' });
    await page.waitForSelector('.context-menu');
    await page.click('.context-menu .menu-item:has-text("删除")');
    await waitFor(async () => {
      const t = (await page.locator('.toast').textContent().catch(() => '')) || '';
      return t.includes('书稿文件夹已不存在，已从书架移除记录');
    }, 8000);
    const missingDialog = await app.evaluate(() => global.__wenhuoDeleteDialog);
    assert(missingDialog && missingDialog.title === '移除失效书稿记录', '外部删除后点删除应弹出失效记录移除确认');
    await waitFor(async () => (await victimCard.count()) === 0, 8000);
    const afterDeleteBooks = await page.evaluate(() => window.wenhuo.invoke('books:list'));
    assert(!afterDeleteBooks.some((b) => b.id === victimBook.id), '失效书稿记录不应继续留在书架数据中');
    assert.strictEqual(
      afterDeleteBooks.filter((b) => b.title === dupTitle).length,
      2,
      '只应移除被外部删除的那一本，其余两本重名书稿保留'
    );
    log('24. 外部删除书稿文件夹后：书架仍可删除该记录，失效登记自动清理');

    // 在原来的目录用同样的书名重新开新书：应直接复用原文件夹名，而不是追加 004
    await createBookWithTitle(dupTitle);
    assert.ok(fs.existsSync(path.join(victimDir, '.meta', 'book.sqlite')), '失效记录清理后应复用原文件夹名重建书稿');
    const afterRecreateBooks = await page.evaluate(() => window.wenhuo.invoke('books:list'));
    assert.strictEqual(
      afterRecreateBooks.filter((b) => b.folderPath === victimDir).length,
      1,
      '重建后同一文件夹路径只应有一条书稿登记'
    );
    assert.strictEqual(afterRecreateBooks.filter((b) => b.title === dupTitle).length, 3, '重建后同名书稿应为 3 本');
    log('25. 外部删除后在原目录重新开同名书稿成功，复用原文件夹名且无重复登记');

    // ===== V1.12.0 旧版登记编号失配自愈 + 外部删除后删除不再卡死 =====
    const preMismatchBooks = await page.evaluate(() => window.wenhuo.invoke('books:list'));
    const mismatchBook = preMismatchBooks.find((b) => b.folderPath === victimDir);
    assert(mismatchBook, '应找到待模拟编号失配的书稿');
    const legacyRegistryId = 'b_legacy_mismatch_001';
    await app.close();

    const { getSql } = require('../electron/services/db.cjs');
    const SQL = await getSql();
    const globalDbFile = path.join(userDataDir, 'library.sqlite');
    assert.ok(fs.existsSync(globalDbFile), '全局库 library.sqlite 应存在');
    const gdb = new SQL.Database(fs.readFileSync(globalDbFile));
    const beforeRes = gdb.exec('SELECT book_id, folder_path FROM book_registry');
    const beforeRows = beforeRes.length ? beforeRes[0].values : [];
    assert(beforeRows.some((r) => r[0] === mismatchBook.id), '全局库应存在该书的登记行');
    gdb.run('UPDATE book_registry SET book_id = ? WHERE book_id = ?', [legacyRegistryId, mismatchBook.id]);
    const settingsRow = gdb.exec("SELECT value FROM app_settings WHERE key = 'settings'");
    if (settingsRow.length && settingsRow[0].values.length) {
      const settingsObj = JSON.parse(settingsRow[0].values[0][0]);
      settingsObj.lastOpenedBookId = legacyRegistryId;
      gdb.run("UPDATE app_settings SET value = ? WHERE key = 'settings'", [JSON.stringify(settingsObj)]);
    }
    fs.writeFileSync(globalDbFile, Buffer.from(gdb.export()));
    gdb.close();

    ({ app, page } = await launchApp());
    await waitShelf(page);
    await page.waitForSelector(`.book-card[data-book-id="${mismatchBook.id}"]`);
    const afterRekey = await page.evaluate(() => window.wenhuo.invoke('books:list'));
    assert(
      afterRekey.some((b) => b.id === mismatchBook.id && b.folderPath === victimDir),
      '自愈后书架卡片应改用书稿内部真实编号'
    );
    const rekeyBoot = await page.evaluate(() => window.wenhuo.invoke('app:bootstrap'));
    assert.strictEqual(rekeyBoot.settings.lastOpenedBookId, mismatchBook.id, '「上次打开」应随登记编号一起改绑');
    log('26. 旧版登记编号失配（registry.book_id ≠ book_info.id）：启动自愈改绑，卡片与登记编号一致');

    // 自愈后再从外部删除文件夹，书架右键删除必须成功移除卡片
    fs.rmSync(victimDir, { recursive: true, force: true });
    assert.ok(!fs.existsSync(victimDir));
    await app.evaluate(({ dialog }) => {
      global.__wenhuoDeleteDialog = null;
      dialog.showMessageBox = async (_win, opts) => {
        global.__wenhuoDeleteDialog = opts;
        return { response: 1 };
      };
    });
    const mismatchCard = page.locator(`.book-card[data-book-id="${mismatchBook.id}"]`);
    await mismatchCard.click({ button: 'right' });
    await page.waitForSelector('.context-menu');
    await page.click('.context-menu .menu-item:has-text("删除")');
    await waitFor(async () => {
      const t = (await page.locator('.toast').textContent().catch(() => '')) || '';
      return t.includes('书稿文件夹已不存在，已从书架移除记录');
    }, 8000);
    const mismatchDialog = await app.evaluate(() => global.__wenhuoDeleteDialog);
    assert(mismatchDialog && mismatchDialog.title === '移除失效书稿记录', '编号失配书稿外部删除后应弹出移除失效记录确认');
    await waitFor(async () => (await mismatchCard.count()) === 0, 8000);
    const afterMismatchDelete = await page.evaluate(() => window.wenhuo.invoke('books:list'));
    assert(
      !afterMismatchDelete.some((b) => b.id === mismatchBook.id || b.folderPath === victimDir),
      '失配书稿外部删除后应能彻底从书架移除'
    );
    log('27. 编号失配自愈后外部删除文件夹：删除成功、卡片消失、无残留登记');

    // ===== V1.13.0 设定卡片跨类型消歧跳转、文中提及跳转、关联选择器与辅助数据合并加载 =====
    const relTitle = '设定关联验证书';
    await createBookWithTitle(relTitle);
    const relBooks = await page.evaluate(() => window.wenhuo.invoke('books:list'));
    const relBook = relBooks.find((b) => b.title === relTitle);
    assert(relBook, '应能创建设定关联验证书');
    await page.evaluate(
      async ({ bookId }) => {
        await window.wenhuo.invoke('cards:saveTypes', {
          bookId,
          types: [
            { name: '人族境界', fields: ['对位妖族', '简介'], order: 0 },
            { name: '妖族境界', fields: ['对位人族', '简介'], order: 1 },
            { name: '人物', fields: ['身份', '简介'], order: 2 },
            { name: '事件', fields: ['简介'], order: 3 },
            { name: '未分类', fields: [], order: 4 },
          ],
        });
        await window.wenhuo.invoke('cards:saveBatch', {
          bookId,
          cards: [
            { id: 'rel_a1', kind: '人族境界', title: '破妄境', fields: [{ key: '对位妖族', value: '妖神境' }, { key: '简介', value: '破妄境可借妖神境之力。' }] },
            { id: 'rel_a2', kind: '妖族境界', title: '妖神境', fields: [{ key: '对位人族', value: '破妄境' }, { key: '简介', value: '妖族对应人族破妄境。' }] },
            { id: 'rel_a3', kind: '未分类', title: '破妄境', fields: [{ key: '对位妖族', value: '妖神境' }] },
            { id: 'rel_a4', kind: '未分类', title: '妖神境', fields: [{ key: '对位人族', value: '破妄境' }] },
            { id: 'rel_a5', kind: '人物', title: '江砚', fields: [{ key: '身份', value: '人族境界修士' }, { key: '简介', value: '常在破妄境与妖神境之间往返。' }] },
            { id: 'rel_a6', kind: '事件', title: '破境试炼', fields: [{ key: '简介', value: '江砚在破妄境附近见到妖神境异象。' }] },
          ],
        });
      },
      { bookId: relBook.id }
    );

    const auxBundle = await page.evaluate((bookId) => window.wenhuo.invoke('books:aux', { bookId }), relBook.id);
    assert.strictEqual(auxBundle.cards.length, 6, 'books:aux 应一次返回全部卡片');
    assert(auxBundle.cardTypes.some((t) => t.name === '妖族境界'), 'books:aux 应同时返回卡片类型');

    await page.click(`.book-card[data-book-id="${relBook.id}"]`);
    await waitWriter(page);
    await waitFor(async () => (await page.locator('.setting-card').count()) === 6, 8000);

    // 同名卡片跨类型：字段名「对位妖族」必须跳到「妖族境界 / 妖神境」，不能跳到未分类同名卡
    await page.click('.setting-card[data-card-id="rel_a1"]');
    await page.waitForSelector('.modal:has-text("破妄境")');
    const jumpChip = page.locator('.modal .jump-chip:has-text("妖神境")').first();
    assert((await jumpChip.count()) === 1, '人族境界卡片应出现跳转到妖族境界的按钮');
    const chipText = await jumpChip.textContent();
    assert(chipText.includes('妖族境界'), `对位妖族应优先匹配妖族境界，实际：${chipText}`);
    await jumpChip.click();
    await waitFor(async () => (await page.locator('.modal-title').textContent().catch(() => '')) === '妖神境');
    assert((await page.textContent('.modal .kind-badge')).includes('妖族境界'), '跳转后应打开妖族境界的妖神境卡片');
    await page.click('.modal-foot button:has-text("关闭")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);

    // 描述文字中提到其他卡片：详情给出「文中提及」跳转按钮
    await page.click('.setting-card[data-card-id="rel_a5"]');
    await page.waitForSelector('.modal:has-text("江砚")');
    await waitFor(async () => (await page.locator('.modal .mention-links .jump-chip').count()) >= 2);
    const mentionTexts = await page.locator('.modal .mention-links .jump-chip').allTextContents();
    assert(mentionTexts.some((t) => t.includes('破妄境')) && mentionTexts.some((t) => t.includes('妖神境')), `文中提及跳转按钮缺失：${mentionTexts.join(' / ')}`);
    await page.click('.modal .mention-links .jump-chip:has-text("破妄境")');
    await waitFor(async () => (await page.locator('.modal-title').textContent().catch(() => '')) === '破妄境');
    await page.click('.modal-foot button:has-text("关闭")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);

    // 编辑卡片时可用跨类型「关联」选择器把已有卡片名称追加到字段值
    await page.click('.setting-card[data-card-id="rel_a5"]');
    await page.waitForSelector('.modal:has-text("江砚")');
    await page.click('.modal-foot button:has-text("编辑卡片")');
    await page.waitForSelector('.edit-form');
    await page.click('.field-row:first-child .field-link-btn');
    await page.waitForSelector('.field-picker');
    await page.fill('.picker-search', '破妄境');
    await page.click('.picker-item:has-text("人族境界"):has-text("破妄境")');
    await waitFor(async () => (await page.inputValue('.field-row:first-child .field-value')).includes('破妄境'));
    const pickedValue = await page.inputValue('.field-row:first-child .field-value');
    assert(pickedValue.includes('人族境界修士') && pickedValue.includes('破妄境'), `关联选择器应追加目标名称：${pickedValue}`);
    await page.click('.modal-foot button:has-text("取消")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    log('28. 设定卡片跨类型消歧跳转、文中提及跳转、关联选择器与 books:aux 合并加载全部通过');

    // ===== V1.14.0/V1.14.1/V1.14.2 四主题写作区高对比文本光标、主题标准形文本指针、占位符与选中文本可见性 =====
    // 当前书稿为刚新建的空白第一章：先验证空段落在聚焦时隐藏占位文字，再逐主题检查对比度与输入模式
    assert((await page.locator('.ProseMirror').count()) === 1, '应处于轻预览写作页');
    assert((await page.locator('.ProseMirror').textContent()).trim() === '', '光标验证书第一章应为空');
    const themeIds = ['ember', 'ink', 'parchment', 'mist'];
    // 避免 Windows/Chromium 单色 I-beam 蒙版在 MPO 合成下瞬时发白，四主题改用标准比例 16×24 小号高对比文本指针（热点 8,12）
    const cursorSpec = {
      ember: { core: '%23fff1d6', edge: '%230a0705' },
      ink: { core: '%23f3f0e8', edge: '%2307090b' },
      parchment: { core: '%231f140c', edge: '%23fffaf0' },
      mist: { core: '%23101820', edge: '%23ffffff' },
    };
    const assertThemeCursor = (cursor, themeId, label) => {
      const spec = cursorSpec[themeId];
      assert(typeof cursor === 'string' && cursor.startsWith('url("data:image/svg+xml'), `${themeId} ${label} 应使用主题高对比标准形文本指针，实际：${cursor}`);
      assert(cursor.includes("width='16' height='24'"), `${themeId} ${label} 文本指针尺寸应为标准比例 16×24，实际：${cursor}`);
      assert(cursor.includes(spec.core) && cursor.includes(spec.edge), `${themeId} ${label} 文本指针应使用该主题高对比深/浅配色，实际：${cursor}`);
      assert(cursor.endsWith(') 8 12, text'), `${themeId} ${label} 文本指针热点应为 8,12 并以 text 兜底，实际：${cursor}`);
    };
    const caretReport = [];
    for (const themeId of themeIds) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), themeId);
      await sleep(80);
      const stylesBefore = await page.evaluate(() => {
        const pm = document.querySelector('.ProseMirror');
        const p = pm.querySelector('p.pm-empty') || pm.querySelector('p');
        const paper = document.querySelector('.editor-paper');
        const pane = document.querySelector('.editor-pane');
        const paperBg = getComputedStyle(paper).backgroundColor;
        const bg = paperBg !== 'rgba(0, 0, 0, 0)' ? paperBg : getComputedStyle(pane).backgroundColor;
        const probe = document.createElement('span');
        probe.style.color = 'var(--text-placeholder)';
        document.body.appendChild(probe);
        const placeholderColor = getComputedStyle(probe).color;
        probe.remove();
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        return {
          bg,
          placeholderColor,
          pmCaret: getComputedStyle(pm).caretColor,
          pmCursor: getComputedStyle(pm).cursor,
          paperCursor: getComputedStyle(paper).cursor,
          placeholderBlurred: p ? getComputedStyle(p, '::before').visibility : 'missing',
        };
      });
      assertThemeCursor(stylesBefore.pmCursor, themeId, '写作区');
      assertThemeCursor(stylesBefore.paperCursor, themeId, '纸页空白处');
      assert.strictEqual(stylesBefore.placeholderBlurred, 'visible', `${themeId} 主题失焦时空白章占位提示应可见`);
      await page.click('.ProseMirror');
      await sleep(80);
      const stylesFocused = await page.evaluate(() => {
        const pm = document.querySelector('.ProseMirror');
        const p = pm.querySelector('p.pm-empty') || pm.querySelector('p');
        return {
          placeholderFocused: p ? getComputedStyle(p, '::before').visibility : 'missing',
          active: document.activeElement === pm,
        };
      });
      assert(stylesFocused.active, `${themeId} 主题点击写作区后 ProseMirror 应获得焦点`);
      assert.strictEqual(stylesFocused.placeholderFocused, 'hidden', `${themeId} 主题聚焦空白章时应隐藏占位提示，避免遮住光标`);
      const bg = parseRgb(stylesBefore.bg);
      const caret = parseRgb(stylesBefore.pmCaret);
      const placeholder = parseRgb(stylesBefore.placeholderColor);
      assert(bg && caret && placeholder, `${themeId} 主题颜色解析失败：${JSON.stringify(stylesBefore)}`);
      const caretContrast = contrastRatio(caret, bg);
      const placeholderContrast = contrastRatio(placeholder, bg);
      assert(caretContrast >= 7, `${themeId} 主题文本光标对比度不足：${caretContrast.toFixed(2)}`);
      assert(placeholderContrast >= 4.5, `${themeId} 主题占位文字对比度不足：${placeholderContrast.toFixed(2)}`);

      // 章节目名输入框：光标与鼠标指针同样必须高对比
      await page.focus('.chapter-title-input');
      const titleStyle = await page.evaluate(() => {
        const el = document.querySelector('.chapter-title-input');
        return { caret: getComputedStyle(el).caretColor, cursor: getComputedStyle(el).cursor, bg: getComputedStyle(el).backgroundColor };
      });
      assertThemeCursor(titleStyle.cursor, themeId, '章节名输入框');
      const titleCaretContrast = contrastRatio(parseRgb(titleStyle.caret), parseRgb(titleStyle.bg === 'rgba(0, 0, 0, 0)' ? stylesBefore.bg : titleStyle.bg));
      assert(titleCaretContrast >= 7, `${themeId} 主题章节名光标对比度不足：${titleCaretContrast.toFixed(2)}`);

      // 源码 / 章纲 / 卷纲三个写作输入模式：光标、鼠标指针与占位文字对比度一致达标
      const modes = [
        { btn: 2, selector: '.source-input' },
        { btn: 3, selector: '.outline-input:not(.volume-outline-input)' },
        { btn: 4, selector: '.volume-outline-input' },
      ];
      for (const mode of modes) {
        await page.click(`.mode-switch .seg-btn:nth-child(${mode.btn})`);
        await page.waitForSelector(mode.selector, { state: 'visible' });
        await page.focus(mode.selector);
        const ms = await page.evaluate((sel) => {
          const el = document.querySelector(sel);
          const cs = getComputedStyle(el);
          return { caret: cs.caretColor, cursor: cs.cursor };
        }, mode.selector);
        assertThemeCursor(ms.cursor, themeId, mode.selector);
        const modeContrast = contrastRatio(parseRgb(ms.caret), bg);
        assert(modeContrast >= 7, `${themeId} 主题 ${mode.selector} 光标对比度不足：${modeContrast.toFixed(2)}`);
      }
      await page.click('.mode-switch .seg-btn:nth-child(1)');
      await page.waitForSelector('.ProseMirror', { state: 'visible' });
      await sleep(150);
      caretReport.push(`${themeId}:${caretContrast.toFixed(1)}`);
    }
    assert.strictEqual(caretReport.length, 4, '应覆盖四套主题');
    log(`29. 四主题写作区高对比文本光标/主题标准形文本指针/占位符失焦隐藏与四写作模式全部通过（${caretReport.join(' / ')}）`);

    // ===== V1.15.0 写作统计 + V1.15.1 即时字数联动：每天净写字数、每天写作时长、全部书稿当前总字数，删除后同步减少 =====
    const readStats = () => page.evaluate(() => window.wenhuo.invoke('stats:get'));
    const readFooterCounts = async () => {
      const raw = (await page.evaluate(() => document.querySelector('.word-stats')?.textContent || '')) || '';
      const nums = (raw.replace(/,/g, '').match(/\d+/g) || []).map(Number);
      const today = await readToday();
      return { chapter: nums[0] || 0, volume: nums[1] || 0, book: nums[2] || 0, today: today.value };
    };

    // 点击写作底栏的今日进度按钮打开统计弹窗，核对概览与每日记录
    await page.click('[data-testid="open-writing-stats"]');
    await page.waitForSelector('[data-testid="writing-stats-modal"]');
    const modalText = (await page.textContent('[data-testid="writing-stats-modal"]')) || '';
    assert(modalText.includes('全部书稿当前总字数') && modalText.includes('今日净写字数') && modalText.includes('今日写作时长'), '统计弹窗应包含三张概览卡');
    assert((await page.locator('[data-testid="stats-daily-list"] tbody tr').count()) >= 1, '统计弹窗应展示每日记录');
    assert((await page.textContent('[data-testid="stats-total"]')).includes('字'), '概览应显示总字数');
    await page.click('.modal-foot .btn-primary:has-text("关闭")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);
    const baseStats = await readStats();
    assert(baseStats && Array.isArray(baseStats.daily) && Array.isArray(baseStats.books), 'stats:get 应返回每日记录与书稿字数列表');

    // 输入约 9 个字并停留 1 秒以上：总字数、今日净写字数、今日写作时长都应增长
    const typedText = '统计验证正文十个字';
    await page.click('.ProseMirror');
    await page.keyboard.press('Control+End');
    const beforeTypingFooter = await readFooterCounts();
    await page.keyboard.type(typedText, { delay: 150 });
    // V1.15.1 实时联动：不等 700ms 自动保存，底栏本章/本卷/全书/今日应在同一拍同步增长
    await waitFor(async () => {
      const f = await readFooterCounts();
      return (
        f.chapter === beforeTypingFooter.chapter + typedText.length &&
        f.volume === beforeTypingFooter.volume + typedText.length &&
        f.book === beforeTypingFooter.book + typedText.length &&
        f.today === beforeTypingFooter.today + typedText.length
      );
    }, 500, 15);
    const bodyHasTyped = () =>
      walk(BOOKS_DIR).some(
        (f) => f.endsWith('.md') && !f.includes(`${path.sep}05_章纲${path.sep}`) && fs.readFileSync(f, 'utf8').includes(typedText)
      );
    await waitFor(async () => bodyHasTyped() && (await page.textContent('.save-state').catch(() => '')).includes('已保存'), 8000);
    let grownStats;
    // 写作时长在本机先累计、约 5 秒批量落盘；等待一次落盘后核对主进程台账已增长
    await waitFor(async () => {
      grownStats = await readStats();
      return (
        grownStats.totalWords === baseStats.totalWords + typedText.length &&
        grownStats.todayWords === baseStats.todayWords + typedText.length &&
        grownStats.todaySeconds > baseStats.todaySeconds
      );
    }, 9000);
    assert(grownStats.todaySeconds > baseStats.todaySeconds, `写作时长应随真实输入增长：${baseStats.todaySeconds} → ${grownStats.todaySeconds}`);
    const grownFooter = await readToday();
    assert.strictEqual(grownFooter.value, grownStats.todayWords, '底栏今日净写字数应与统计台账一致');

    // 删掉刚输入的后 4 个字：底栏立刻同步下降，随后总字数与今日净写字数落盘同步下降
    const beforeDeleteFooter = await readFooterCounts();
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('Backspace');
    await waitFor(async () => {
      const f = await readFooterCounts();
      return (
        f.chapter === beforeDeleteFooter.chapter - 4 &&
        f.volume === beforeDeleteFooter.volume - 4 &&
        f.book === beforeDeleteFooter.book - 4 &&
        f.today === beforeDeleteFooter.today - 4
      );
    }, 500, 15);
    await waitFor(async () => {
      const s = await readStats();
      return s.totalWords === baseStats.totalWords + (typedText.length - 4) && s.todayWords === baseStats.todayWords + (typedText.length - 4);
    }, 8000);
    const afterWordDelete = await readStats();

    // 弹窗内数据与台账一致
    await page.click('[data-testid="open-writing-stats"]');
    await page.waitForSelector('[data-testid="writing-stats-modal"]');
    await waitFor(async () => {
      const totalText = (await page.textContent('[data-testid="stats-total"]').catch(() => '')) || '';
      const todayText = (await page.textContent('[data-testid="stats-today-words"]').catch(() => '')) || '';
      return totalText.includes(String(afterWordDelete.totalWords).replace(/\B(?=(\d{3})+(?!\d))/g, ',')) && todayText.includes('+');
    }, 8000);
    await page.screenshot({ path: path.join(E2E_DIR, '06-writing-stats.png') });
    await page.click('.modal-foot .btn-primary:has-text("关闭")');
    await waitFor(async () => (await page.locator('.modal').count()) === 0);

    // 删除当前章 → 统计总字数与今日净写字数同步扣减；从回收站恢复后同步还原
    await page.locator('.chapter-row.active').click({ button: 'right' });
    await page.waitForSelector('.context-menu');
    await page.click('.context-menu .menu-item:has-text("删除本章")');
    await waitFor(async () => {
      const s = await readStats();
      return s.totalWords === baseStats.totalWords && s.todayWords === baseStats.todayWords;
    }, 8000);
    await page.click('.trash-entry');
    await page.waitForSelector('.trash-item');
    await page.click('.trash-item .btn:has-text("恢复")');
    await waitFor(async () => {
      const s = await readStats();
      return s.totalWords === baseStats.totalWords + (typedText.length - 4) && s.todayWords === baseStats.todayWords + (typedText.length - 4);
    }, 8000);
    await page.click('.side-title .back-btn');
    await sleep(400);
    const restoredStats = await readStats();
    assert.strictEqual(restoredStats.totalWords, baseStats.totalWords + (typedText.length - 4), '恢复章节后总字数应还原');
    assert.strictEqual(restoredStats.daily[0].seconds, restoredStats.todaySeconds, '每日记录的今日时长应与今日写作时长一致');
    log('30. V1.15.0/V1.15.1 写作统计：弹窗三概览与每日记录、输入与退格即时联动四栏字数、落盘一致、写作时长累计、删章扣减与恢复还原全部通过');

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