/**
 * 打包产物冒烟测试：直接启动 release/win-unpacked/文火.exe，验证 asar 解包后的 sql.js WASM 可工作
 * 覆盖：启动进书架 → 离线拦截 → 开新书（空书名）→ 输入并自动保存 → Markdown 落盘且 sqlite 不含正文
 * 运行：node tests\smoke-packaged.cjs
 * 服务需求：REQ-015、REQ-016、REQ-031、REQ-054、REQ-055、REQ-058、REQ-067、REQ-068、REQ-069、REQ-073、REQ-074、REQ-075；对应功能：FEAT-007、FEAT-009、FEAT-017、FEAT-043、FEAT-044、FEAT-045、FEAT-052、FEAT-054、FEAT-055、FEAT-056、FEAT-060、FEAT-061、FEAT-062（打包产物冒烟，依赖 ADR-0012、ADR-0016、ADR-0017、ADR-0018、ADR-0019、ADR-0021）
 */
'use strict';

const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { _electron: electron } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const SMOKE_DIR = path.join(ROOT, '.e2e-packaged');
const USER_DATA = path.join(SMOKE_DIR, 'userdata');
const BOOKS_DIR = path.join(SMOKE_DIR, 'books');
const EXE = path.join(ROOT, 'release', 'win-unpacked', '文火.exe');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...args) => console.log('[smoke-packaged]', ...args);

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

(async () => {
  assert(fs.existsSync(EXE), `找不到打包产物：${EXE}，请先运行 npm run build`);
  fs.rmSync(SMOKE_DIR, { recursive: true, force: true });
  fs.mkdirSync(BOOKS_DIR, { recursive: true });

  let app;
  const pageErrors = [];
  try {
    app = await electron.launch({
      executablePath: EXE,
      args: [`--user-data-dir=${USER_DATA}`],
      timeout: 60000,
    });
    const page = await app.firstWindow();
    page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (text.includes('ERR_BLOCKED_BY_CLIENT')) return;
      pageErrors.push(`console.error: ${text}`);
    });

    await page.waitForSelector('.shelf', { timeout: 30000 });
    await sleep(300);
    log('1. 打包版启动进入书架');

    const boot = await page.evaluate(() => window.wenhuo.invoke('app:bootstrap'));
    assert(boot.paths.userDataDir.toLowerCase().startsWith(SMOKE_DIR.toLowerCase()), '用户数据目录未隔离');
    assert.strictEqual(boot.version, '1.16.0');

    const offline = await page.evaluate(async () => {
      try {
        await fetch('https://example.com/', { cache: 'no-store' });
        return 'reachable';
      } catch (_) {
        return 'blocked';
      }
    });
    assert.strictEqual(offline, 'blocked', '打包版外网请求应被离线拦截');
    log('2. 离线拦截生效');

    await page.evaluate((dir) => window.wenhuo.invoke('settings:update', { defaultSaveDir: dir }), BOOKS_DIR);
    await page.reload();
    await page.waitForSelector('.shelf', { timeout: 20000 });
    await sleep(300);

    await page.click('.shelf-top .btn-primary');
    await page.waitForSelector('.modal');
    await page.click('.modal-foot .btn-primary');
    await page.waitForSelector('.writer', { timeout: 20000 });
    await page.waitForSelector('.ProseMirror', { timeout: 12000 });
    await sleep(400);
    log('3. 空书名开新书成功，进入写作页');

    await page.click('.ProseMirror');
    await page.keyboard.type('打包版冒烟：文火离线写作测试。');
    await sleep(1400);
    const saveText = await page.textContent('.save-state');
    assert(saveText.includes('已保存'), `自动保存状态异常：${saveText}`);

    const mds = walk(BOOKS_DIR).filter((f) => f.endsWith('.md'));
    const target = mds.find((f) => f.includes(`${path.sep}第01卷${path.sep}`) && path.basename(f) === '第0001章.md');
    assert(target, '找不到打包版生成的第01卷/第0001章.md');
    assert(fs.readFileSync(target, 'utf8').includes('打包版冒烟：文火离线写作测试。'), 'Markdown 未落盘正文');
    const dailyText = (await page.textContent('.daily-goal')) || '';
    assert(dailyText.includes('今日') && dailyText.includes('/ 2,000'), `打包版底栏应显示今日写作进度与默认目标：${dailyText}`);
    const stats = await page.evaluate(() => window.wenhuo.invoke('stats:get'));
    assert(stats.todayWords > 0 && stats.totalWords > 0, `打包版保存后应累计今日净写字数与总字数：${JSON.stringify(stats)}`);
    assert(
      (await page.evaluate(() => window.localStorage.getItem('wenhuo:daily-words'))) === null,
      '打包版应使用主进程写作统计台账，不再依赖旧 localStorage 今日进度'
    );

    const dbs = walk(BOOKS_DIR).filter((f) => f.endsWith('book.sqlite'));
    assert(dbs.length >= 1, '找不到 book.sqlite');
    assert(!fs.readFileSync(dbs[0]).includes(Buffer.from('打包版冒烟', 'utf8')), '正文不应写入 sqlite');
    log('4. 自动保存落盘 Markdown，sqlite 不含正文');

    await page.keyboard.press('Control+K');
    await page.waitForSelector('.palette-panel', { timeout: 6000 });
    await page.fill('.palette-input', '轻预览');
    await page.waitForSelector('.palette-item', { timeout: 4000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.palette-panel', { state: 'detached', timeout: 4000 });
    const clipBack = await page.evaluate(async () => {
      await window.wenhuo.invoke('clipboard:writeText', { text: '文火V110剪贴板' });
      return window.wenhuo.invoke('clipboard:readText');
    });
    assert.strictEqual(clipBack, '文火V110剪贴板', '打包版剪贴板 IPC 应能读写纯文本');
    const aiPrompt = await page.evaluate(() => window.wenhuo.invoke('aiTemplate:prompt'));
    assert(String(aiPrompt).includes('文火 AI 书稿模板') && String(aiPrompt).includes('wenhuo-book.json'), '打包版 AI 模板提示词 IPC 应返回完整提示词');
    log('5. 打包版 Ctrl+K 命令面板、剪贴板与 AI 模板提示词 IPC 正常');

    assert.strictEqual(pageErrors.length, 0, `页面错误：${pageErrors.join(' | ')}`);
    log('ALL PASSED');
  } finally {
    if (app) await app.close().catch(() => {});
  }
})().catch((err) => {
  console.error('[smoke-packaged] FAILED:', err && err.stack ? err.stack : err);
  process.exit(1);
});