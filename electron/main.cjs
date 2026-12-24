/**
 * Electron 主进程：窗口、离线拦截、原生对话框与 IPC 路由
 * 本进程只负责文件系统、SQLite 与窗口；界面与编辑全部在渲染进程完成。
 * 服务需求：REQ-013、REQ-027、REQ-028、REQ-033、REQ-044、REQ-054、REQ-062、REQ-064、REQ-065、REQ-066、REQ-067、REQ-069、REQ-070、REQ-072、REQ-074、REQ-075；对应功能：FEAT-023、FEAT-025、FEAT-016、FEAT-017、FEAT-035、FEAT-043、FEAT-049、FEAT-051、FEAT-052、FEAT-053、FEAT-054、FEAT-056、FEAT-057、FEAT-059、FEAT-061、FEAT-062；依据：ADR-0002、ADR-0006、ADR-0007、ADR-0008、ADR-0009、ADR-0012、ADR-0013、ADR-0015、ADR-0019、ADR-0021
 */
'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, session, Menu, clipboard } = require('electron');
const fs = require('fs');
const path = require('path');
const { Library, sanitizeFileName } = require('./services/library.cjs');
const { readAiTemplatePrompt } = require('./services/aiTemplate.cjs');
const { atomicWriteFile, nowIso } = require('./services/db.cjs');

const isDev = process.argv.includes('--dev');
const DEV_URL = 'http://127.0.0.1:5173';
let mainWindow = null;
let library = null;
let windowStateTimer = null;
let windowState = { width: 1400, height: 900, x: undefined, y: undefined, maximized: false };
const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
};

function stateFile() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadWindowState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    if (parsed && Number.isFinite(parsed.width) && Number.isFinite(parsed.height)) {
      windowState = {
        width: Math.max(1080, Math.min(4096, parsed.width)),
        height: Math.max(700, Math.min(2400, parsed.height)),
        x: Number.isFinite(parsed.x) ? parsed.x : undefined,
        y: Number.isFinite(parsed.y) ? parsed.y : undefined,
        maximized: !!parsed.maximized,
      };
    }
  } catch (_) {
    // 首次运行使用默认窗口尺寸
  }
}

function screenHasPoint(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const { screen } = require('electron');
  return screen.getAllDisplays().some((display) => {
    const b = display.bounds;
    return x >= b.x - 60 && y >= b.y - 60 && x < b.x + b.width && y < b.y + b.height;
  });
}

function saveWindowStateNow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = mainWindow.getNormalBounds ? mainWindow.getNormalBounds() : mainWindow.getBounds();
  const data = {
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    maximized: mainWindow.isMaximized(),
  };
  try {
    fs.writeFileSync(stateFile(), JSON.stringify(data));
  } catch (_) {
    // ignore
  }
}

function scheduleWindowStateSave() {
  if (windowStateTimer) clearTimeout(windowStateTimer);
  windowStateTimer = setTimeout(saveWindowStateNow, 350);
}

function createWindow() {
  loadWindowState();
  const options = {
    width: windowState.width,
    height: windowState.height,
    minWidth: 1080,
    minHeight: 700,
    show: false,
    backgroundColor: '#14100c',
    title: '文火',
    icon: fs.existsSync(path.join(__dirname, '..', 'build', 'icon.ico')) ? path.join(__dirname, '..', 'build', 'icon.ico') : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  };
  if (screenHasPoint(windowState.x, windowState.y)) {
    options.x = windowState.x;
    options.y = windowState.y;
  }
  mainWindow = new BrowserWindow(options);
  Menu.setApplicationMenu(null);

  if (windowState.maximized) mainWindow.maximize();
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('resize', scheduleWindowStateSave);
  mainWindow.on('move', scheduleWindowStateSave);
  mainWindow.on('close', saveWindowStateNow);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = isDev ? url.startsWith(DEV_URL) : url.startsWith('file://');
    if (!allowed) event.preventDefault();
  });

  if (isDev) mainWindow.loadURL(DEV_URL);
  else mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

function enforceOffline() {
  // 离线红线：阻断一切外网请求；开发模式只放行本机 Vite 服务
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url || '';
    if (url.startsWith('file://') || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('devtools://')) {
      return callback({});
    }
    if (isDev && (url.startsWith(`${DEV_URL}/`) || url.startsWith('ws://127.0.0.1:5173/'))) {
      return callback({});
    }
    if (isDev && url === DEV_URL) return callback({});
    return callback({ cancel: true });
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
}

function requireString(value, label) {
  if (typeof value !== 'string' || !value) throw new Error(`${label}不能为空`);
  return value;
}

function withMainWindow(fn) {
  return async (_event, payload) => fn(payload || {});
}

/**
 * 删除书稿：无论书稿文件夹是否还在、登记编号是否失配、登记记录是否残留，
 * 点「删除」并确认后都必须把书稿从书架移除，绝不再抛「书稿不在书库中」把卡片卡死。
 * 服务需求：REQ-071；对应功能：FEAT-058；依据：ADR-0014
 */
async function confirmDeleteBook(bookId) {
  let row = library.getRegistryEntry(bookId);
  let folderPath = row ? row.folder_path : '';

  // 删除前先做一次登记自愈：旧版遗留的登记编号失配会在这里改回书稿内部真实编号
  try {
    await library.reconcileRegistry();
  } catch (err) {
    console.warn('[main] 删除前整理书稿登记失败：', err.message);
  }
  if (!row) {
    row = library.getRegistryEntry(bookId);
    if (row) folderPath = row.folder_path;
  }

  const fallbackTitle = path.basename(folderPath || '') || '未命名书稿';

  // 登记表里彻底找不到（幽灵卡片 / 外部删除后已被自动清理）：直接忘掉它，保证点删除一定成功
  if (!folderPath) {
    library.forgetBook(bookId, '');
    return { deleted: true, missing: true, orphan: true };
  }

  const folderExists = fs.existsSync(folderPath);
  const dbExists = folderExists && fs.existsSync(path.join(folderPath, '.meta', 'book.sqlite'));

  // 文件夹已在软件外部被删除/移动：不再要求书稿可打开，确认后直接把相关登记从书架移除
  if (!folderExists) {
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['取消', '从书架移除'],
      defaultId: 0,
      cancelId: 0,
      title: '移除失效书稿记录',
      message: `《${fallbackTitle}》的书稿文件夹已不存在`,
      detail: '书稿文件夹可能已在软件外部被删除或移动。是否从书架移除这条记录？此操作不会删除磁盘上的任何其他文件。',
      noLink: true,
    });
    if (response !== 1) return { deleted: false };
    library.forgetBook(bookId, folderPath);
    return { deleted: true, missing: true };
  }

  let title = fallbackTitle;
  if (dbExists) {
    try {
      const store = await library.getBook(row ? row.book_id : bookId);
      const state = store.getState();
      title = state.info.title || title;
    } catch (_) {
      // 元数据损坏时仍允许把整个文件夹移入系统回收站，避免书稿卡在书架无法删除
    }
  }
  const incomplete = !dbExists;
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    buttons: ['取消', '删除'],
    defaultId: 0,
    cancelId: 0,
    title: '删除书稿',
    message: `删除《${title}》？`,
    detail: incomplete
      ? '书稿文件夹不完整（缺少或损坏 .meta/book.sqlite），整个文件夹仍会被移入系统回收站，不会立即永久删除。'
      : '整个书稿文件夹将被移入系统回收站，不会立即永久删除。书稿若有未完成内容请先确认已保存。',
    noLink: true,
  });
  if (response !== 1) return { deleted: false };
  try {
    await shell.trashItem(folderPath);
  } catch (err) {
    // 回收站操作失败但文件夹此时已不存在（例如恰好被外部删除）：按失效记录处理
    if (!fs.existsSync(folderPath)) {
      library.forgetBook(bookId, folderPath);
      return { deleted: true, missing: true };
    }
    // 回收站不可用（如某些外接盘/权限受限）：给出明确说明并允许用户确认后直接永久删除，确保仍可删掉
    const { response: force } = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['取消', '永久删除'],
      defaultId: 0,
      cancelId: 0,
      title: '永久删除书稿文件夹',
      message: `移入系统回收站失败，是否永久删除《${title}》？`,
      detail: `回收站不可用：${err.message}\n\n选择「永久删除」将直接删除整个书稿文件夹，删除后无法从回收站恢复。`,
      noLink: true,
    });
    if (force !== 1) throw new Error(`移入系统回收站失败：${err.message}`);
    try {
      fs.rmSync(folderPath, { recursive: true, force: true });
    } catch (rmErr) {
      if (fs.existsSync(folderPath)) throw new Error(`删除书稿文件夹失败：${rmErr.message}`);
    }
    library.forgetBook(bookId, folderPath);
    return { deleted: true, permanent: true, incomplete };
  }
  library.forgetBook(bookId, folderPath);
  return incomplete ? { deleted: true, incomplete: true } : { deleted: true };
}

function registerIpc() {
  const handle = (channel, fn) => ipcMain.handle(channel, withMainWindow(fn));

  handle('app:bootstrap', async () => {
    const books = await library.listBooks();
    let stats = null;
    try {
      stats = await library.getWritingStats();
    } catch (err) {
      console.warn('[stats] 启动时读取写作统计失败：', err && err.message ? err.message : err);
    }
    return {
      settings: library.getSettings(),
      books,
      stats,
      paths: {
        userDataDir: library.userDataDir,
        defaultBooksDir: library.defaultBooksDir,
      },
      version: app.getVersion(),
      platform: process.platform,
    };
  });

  // V1.15.0：本机写作统计（REQ-074 / FEAT-061 / ADR-0019）——每日净写字数、每日写作时长与全部书稿当前总字数
  handle('stats:get', async () => library.getWritingStats());
  handle('stats:addSeconds', async ({ seconds } = {}) => library.addWritingSeconds(seconds));
  handle('stats:seedLegacyWords', async ({ words } = {}) => library.seedLegacyWritingWords(words));

  // 关闭窗口前同步落盘：把尚未批量提交的写作秒数写入本机统计台账
  ipcMain.on('stats:addSecondsSync', (event, payload) => {
    try {
      const seconds = Number(payload && payload.seconds);
      const result = library.addWritingSeconds(seconds);
      event.returnValue = { ok: true, ...result };
    } catch (err) {
      event.returnValue = { ok: false, error: err && err.message ? err.message : String(err) };
    }
  });

  handle('settings:update', async (partial) => library.updateSettings(partial));

  // V1.8.0：章纲 / 卷纲模板复制与粘贴（仅在本机系统剪贴板读写纯文本，不联网）
  handle('clipboard:writeText', async ({ text } = {}) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });
  handle('clipboard:readText', async () => clipboard.readText() || '');

  handle('books:list', async () => library.listBooks());
  handle('books:create', async (payload) => library.createBook(payload));
  handle('books:open', async ({ bookId }) => library.openBook(requireString(bookId, '书稿编号')));
  handle('books:getState', async ({ bookId }) => (await library.getBook(requireString(bookId, '书稿编号'))).getState());
  handle('books:update', async ({ bookId, patch }) => library.updateBook(requireString(bookId, '书稿编号'), patch || {}));

  handle('books:pickImage', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择封面图片（可跳过）',
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const file = result.filePaths[0];
    const ext = path.extname(file).toLowerCase();
    const mime = MIME_BY_EXT[ext] || 'image/png';
    const dataUrl = `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
    return { path: file, dataUrl, name: path.basename(file) };
  });

  handle('books:chooseCover', async ({ bookId }) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '更换封面',
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return library.setBookCover(requireString(bookId, '书稿编号'), result.filePaths[0]);
  });

  handle('books:setArchived', async ({ bookId, archived }) => {
    const state = await library.updateBook(requireString(bookId, '书稿编号'), { archived: !!archived });
    return state;
  });

  handle('books:delete', async ({ bookId }) => confirmDeleteBook(requireString(bookId, '书稿编号')));

  handle('books:import', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '导入已有书稿文件夹',
      properties: ['openDirectory'],
      buttonLabel: '导入此书稿',
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return library.importBookFolder(result.filePaths[0]);
  });

  handle('books:pickDirectory', async ({ defaultPath } = {}) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择书稿保存位置',
      defaultPath: defaultPath || app.getPath('documents'),
      properties: ['openDirectory', 'createDirectory'],
      buttonLabel: '选择此文件夹',
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });

  handle('books:backup', async ({ bookId }) => {
    const id = requireString(bookId, '书稿编号');
    const store = await library.getBook(id);
    const state = store.getState();
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
    const dir = path.join(store.folderPath, '04_导出备份', '导出');
    const defaultPath = path.join(dir, `backup-${sanitizeFileName(state.info.title || '未命名书稿', 'book')}-${stamp}.zip`);
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '备份书稿',
      defaultPath,
      filters: [{ name: 'ZIP 备份包', extensions: ['zip'] }],
    });
    if (result.canceled || !result.filePath) return null;
    return library.backupBookTo(id, result.filePath);
  });

  handle('books:export', async ({ bookId, scope, volumeId, volumeIds, chapterIds, format, content, typeNames }) => {
    const id = requireString(bookId, '书稿编号');
    const contentValue =
      content === 'outline' ? 'outline' : content === 'settings' ? 'settings' : content === 'all' ? 'all' : 'book';
    const built = await library.buildExport(id, {
      scope,
      volumeId,
      volumeIds,
      chapterIds,
      format,
      content: contentValue,
      typeNames: Array.isArray(typeNames) ? typeNames.map(String) : undefined,
    });
    fs.mkdirSync(built.defaultDir, { recursive: true });
    const filtersByFormat = {
      md: [{ name: 'Markdown', extensions: ['md'] }],
      txt: [{ name: '纯文本', extensions: ['txt'] }],
      epub: [{ name: 'EPUB 电子书', extensions: ['epub'] }],
      html: [{ name: 'HTML 网页', extensions: ['html'] }],
      docx: [{ name: 'Word 文档', extensions: ['docx'] }],
      json: [{ name: 'JSON 数据', extensions: ['json'] }],
      zip: [{ name: 'ZIP 压缩包', extensions: ['zip'] }],
    };
    const effectiveFormat = path.extname(built.suggestedName).replace(/^\./, '').toLowerCase() || 'md';
    const dialogTitles = {
      book: '导出书稿',
      outline: '导出大纲（卷纲与章纲）',
      settings: '导出整个设定',
      all: '导出全部内容',
    };
    const result = await dialog.showSaveDialog(mainWindow, {
      title: dialogTitles[contentValue] || '导出书稿',
      defaultPath: path.join(built.defaultDir, built.suggestedName),
      filters: filtersByFormat[effectiveFormat] || filtersByFormat.md,
    });
    if (result.canceled || !result.filePath) return null;
    atomicWriteFile(result.filePath, built.content);
    return { path: result.filePath };
  });

  handle('data:exportAll', async () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
    const defaultPath = path.join(app.getPath('documents'), `文火完整数据-${stamp}.zip`);
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出完整数据',
      defaultPath,
      filters: [{ name: 'ZIP 完整数据包', extensions: ['zip'] }],
    });
    if (result.canceled || !result.filePath) return null;
    return library.exportAllData(result.filePath, { appVersion: app.getVersion() });
  });

  handle('data:importAll', async ({ mode } = {}) => {
    const fromFolder = mode === 'folder';
    const dialogOptions = {
      title: fromFolder ? '从文件夹导入完整数据' : '从 ZIP 数据包导入完整数据',
      properties: fromFolder ? ['openDirectory'] : ['openFile'],
      buttonLabel: '导入数据',
    };
    if (!fromFolder) {
      dialogOptions.filters = [{ name: 'ZIP 完整数据包', extensions: ['zip'] }];
    }
    const result = await dialog.showOpenDialog(mainWindow, dialogOptions);
    if (result.canceled || !result.filePaths[0]) return null;
    return library.importAllData(result.filePaths[0], { mode: fromFolder ? 'folder' : 'zip' });
  });

  // V1.10.0：AI 书稿模板包（REQ-069 / FEAT-056）——仅本机打包/解析纯文本，不联网、不调用 AI
  handle('aiTemplate:prompt', async () => readAiTemplatePrompt());
  handle('aiTemplate:export', async () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
    const defaultPath = path.join(app.getPath('documents'), `文火AI书稿模板-${stamp}.zip`);
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出完整 AI 书稿模板',
      defaultPath,
      filters: [{ name: 'ZIP 模板包', extensions: ['zip'] }],
    });
    if (result.canceled || !result.filePath) return null;
    return library.exportAiTemplate(result.filePath);
  });
  handle('aiTemplate:importFile', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择 AI 写好的书稿工程（ZIP 或单文件文本包）',
      properties: ['openFile'],
      buttonLabel: '导入此书稿',
      filters: [{ name: 'AI 书稿工程（ZIP / 文本包）', extensions: ['zip', 'txt', 'md'] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const file = result.filePaths[0];
    const ext = path.extname(file).toLowerCase();
    if (ext === '.zip') return library.importAiTemplate({ type: 'zip', path: file });
    return library.importAiTemplate({ type: 'text', text: fs.readFileSync(file, 'utf8') });
  });
  handle('aiTemplate:importFolder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择 AI 写好的书稿工程文件夹',
      properties: ['openDirectory'],
      buttonLabel: '导入此书稿',
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return library.importAiTemplate({ type: 'folder', path: result.filePaths[0] });
  });
  handle('aiTemplate:importPaste', async ({ text } = {}) => library.importAiTemplate({ type: 'text', text: String(text || '') }));

  handle('books:search', async ({ bookId, query, options }) =>
    library.searchBook(requireString(bookId, '书稿编号'), query, options || {})
  );
  handle('books:replace', async ({ bookId, query, replacement, options }) =>
    library.replaceBook(requireString(bookId, '书稿编号'), query, replacement, options || {})
  );

  // ---- 卷 / 章 / 快照 ----
  const simple = (channel, method, key) =>
    handle(channel, async (payload) => library[method](requireString(payload[key], key), ...(payload.args || [])));

  handle('volumes:create', async ({ bookId }) => library.createVolume(requireString(bookId, '书稿编号')));
  handle('volumes:update', async ({ bookId, volumeId, patch }) =>
    library.updateVolume(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'), patch || {})
  );
  handle('volumes:move', async ({ bookId, volumeId, targetIndex }) =>
    library.moveVolume(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'), targetIndex)
  );
  handle('volumes:duplicate', async ({ bookId, volumeId }) =>
    library.duplicateVolume(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'))
  );
  handle('volumes:delete', async ({ bookId, volumeId }) =>
    library.deleteVolume(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'))
  );
  handle('volumes:restore', async ({ bookId, volumeId }) =>
    library.restoreVolume(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'))
  );
  handle('volumes:purge', async ({ bookId, volumeId }) =>
    library.purgeVolume(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'))
  );
  handle('volumes:readOutline', async ({ bookId, volumeId }) =>
    library.readVolumeOutline(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'))
  );
  handle('volumes:saveOutline', async ({ bookId, volumeId, markdown }) =>
    library.saveVolumeOutline(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'), markdown)
  );

  handle('chapters:create', async ({ bookId, volumeId }) =>
    library.createChapter(requireString(bookId, '书稿编号'), requireString(volumeId, '卷编号'))
  );
  handle('chapters:update', async ({ bookId, chapterId, patch }) =>
    library.updateChapter(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'), patch || {})
  );
  handle('chapters:move', async ({ bookId, chapterId, targetVolumeId, targetIndex }) =>
    library.moveChapter(
      requireString(bookId, '书稿编号'),
      requireString(chapterId, '章编号'),
      requireString(targetVolumeId, '目标卷编号'),
      targetIndex
    )
  );
  handle('chapters:duplicate', async ({ bookId, chapterId }) =>
    library.duplicateChapter(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'))
  );
  handle('chapters:delete', async ({ bookId, chapterId }) =>
    library.deleteChapter(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'))
  );
  handle('chapters:restore', async ({ bookId, chapterId }) =>
    library.restoreChapter(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'))
  );
  handle('chapters:purge', async ({ bookId, chapterId }) =>
    library.purgeChapter(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'))
  );
  handle('chapters:read', async ({ bookId, chapterId }) =>
    library.readChapter(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'))
  );
  handle('chapters:save', async ({ bookId, chapterId, markdown, wordCount }) =>
    library.saveChapter(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'), markdown, wordCount)
  );
  handle('chapters:readOutline', async ({ bookId, chapterId }) =>
    library.readOutline(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'))
  );
  handle('chapters:saveOutline', async ({ bookId, chapterId, markdown }) =>
    library.saveOutline(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'), markdown)
  );

  // 关闭窗口前同步落盘：只允许写当前已缓存书稿的正文文件
  ipcMain.on('chapter:save-sync', (event, payload) => {
    try {
      const { bookId, chapterId, markdown, wordCount } = payload || {};
      const cached = library && library.cache.get(bookId);
      if (!cached) {
        event.returnValue = { ok: false, error: '书稿未打开' };
        return;
      }
      const result = cached.store.saveChapter(chapterId, markdown, wordCount);
      event.returnValue = { ok: true, ...result };
    } catch (err) {
      event.returnValue = { ok: false, error: err.message };
    }
  });

  // 关闭窗口前同步落盘：只允许写当前已缓存书稿的章纲文件
  ipcMain.on('chapter:outline-save-sync', (event, payload) => {
    try {
      const { bookId, chapterId, markdown } = payload || {};
      const cached = library && library.cache.get(bookId);
      if (!cached) {
        event.returnValue = { ok: false, error: '书稿未打开' };
        return;
      }
      const result = cached.store.saveOutline(chapterId, markdown);
      event.returnValue = { ok: true, ...result };
    } catch (err) {
      event.returnValue = { ok: false, error: err.message };
    }
  });

  // 关闭窗口前同步落盘：只允许写当前已缓存书稿的卷纲文件
  ipcMain.on('volume:outline-save-sync', (event, payload) => {
    try {
      const { bookId, volumeId, markdown } = payload || {};
      const cached = library && library.cache.get(bookId);
      if (!cached) {
        event.returnValue = { ok: false, error: '书稿未打开' };
        return;
      }
      const result = cached.store.saveVolumeOutline(volumeId, markdown);
      event.returnValue = { ok: true, ...result };
    } catch (err) {
      event.returnValue = { ok: false, error: err.message };
    }
  });

  handle('snapshots:list', async ({ bookId, chapterId }) =>
    library.listSnapshots(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'))
  );
  handle('snapshots:create', async ({ bookId, chapterId, markdown, reason }) =>
    library.createSnapshot(requireString(bookId, '书稿编号'), requireString(chapterId, '章编号'), markdown, reason || 'manual')
  );
  handle('snapshots:read', async ({ bookId, snapshotId }) =>
    library.readSnapshot(requireString(bookId, '书稿编号'), requireString(snapshotId, '快照编号'))
  );
  handle('snapshots:restore', async ({ bookId, snapshotId }) =>
    library.restoreSnapshot(requireString(bookId, '书稿编号'), requireString(snapshotId, '快照编号'))
  );
  handle('snapshots:delete', async ({ bookId, snapshotId }) =>
    library.deleteSnapshot(requireString(bookId, '书稿编号'), requireString(snapshotId, '快照编号'))
  );

  // ---- 设定 / 灵感 / 拖入导入 ----
  handle('books:aux', async ({ bookId }) => library.loadBookAux(requireString(bookId, '书稿编号')));
  handle('cards:list', async ({ bookId }) => library.listCards(requireString(bookId, '书稿编号')));
  handle('cards:save', async ({ bookId, card }) => library.saveCard(requireString(bookId, '书稿编号'), card || {}));
  handle('cards:saveBatch', async ({ bookId, cards }) =>
    library.saveCards(requireString(bookId, '书稿编号'), Array.isArray(cards) ? cards : [])
  );
  handle('cards:delete', async ({ bookId, cardId }) => library.deleteCard(requireString(bookId, '书稿编号'), cardId));
  handle('cards:listTypes', async ({ bookId }) => library.listCardTypes(requireString(bookId, '书稿编号')));
  handle('cards:saveTypes', async ({ bookId, types }) =>
    library.saveCardTypes(requireString(bookId, '书稿编号'), Array.isArray(types) ? types : [])
  );
  handle('cards:parseTemplate', async ({ bookId, text, fallbackKind }) =>
    library.parseCardTemplate(requireString(bookId, '书稿编号'), String(text || ''), fallbackKind || '人物')
  );
  handle('inspirations:list', async ({ bookId }) => library.listInspirations(requireString(bookId, '书稿编号')));
  handle('inspirations:save', async ({ bookId, item }) => library.saveInspiration(requireString(bookId, '书稿编号'), item || {}));
  handle('inspirations:delete', async ({ bookId, itemId }) => library.deleteInspiration(requireString(bookId, '书稿编号'), itemId));
  handle('files:importDropped', async ({ bookId, volumeId, files }) =>
    library.importDroppedFiles(requireString(bookId, '书稿编号'), volumeId || null, files || [])
  );

  handle('window:setFullscreen', async ({ flag }) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setFullScreen(!!flag);
    return !!(mainWindow && mainWindow.isFullScreen());
  });
}

async function boot() {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
    return;
  }
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  await app.whenReady();
  loadWindowState();

  library = new Library({
    userDataDir: app.getPath('userData'),
    defaultBooksDir: path.join(app.getPath('documents'), '文火书稿'),
  });
  await library.init();
  library.startAutoBackup((err) => console.warn('[auto-backup]', err && err.message ? err.message : err));

  enforceOffline();
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
  app.on('before-quit', () => {
    saveWindowStateNow();
    if (library) library.stopAutoBackup();
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

app.whenReady().catch((err) => {
  console.error(err);
  app.quit();
});

boot().catch((err) => {
  console.error('[boot]', err);
  try {
    dialog.showErrorBox('文火启动失败', err && err.message ? err.message : String(err));
  } catch (_) {
    // ignore
  }
  app.quit();
});