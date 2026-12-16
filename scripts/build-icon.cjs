/**
 * 从 build/icon.svg 生成 build/icon.png（512）与 build/icon.ico（16/24/32/48/64/128/256 多尺寸）
 * 运行：npx electron scripts\build-icon.cjs
 * 服务需求：REQ-046；对应功能：FEAT-037（品牌视觉资产）
 */
'use strict';

const { app, BrowserWindow, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SVG = path.join(ROOT, 'build', 'icon.svg');
const PNG = path.join(ROOT, 'build', 'icon.png');
const ICO = path.join(ROOT, 'build', 'icon.ico');
const SIZES = [16, 24, 32, 48, 64, 128, 256];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const svg = fs.readFileSync(SVG, 'utf8');
  const win = new BrowserWindow({
    width: 512,
    height: 512,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: { offscreen: false },
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:512px;height:512px;background:transparent;overflow:hidden}svg{display:block;width:512px;height:512px}</style></head><body>${svg}</body></html>`;
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await sleep(400);
  const shot = await win.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 });
  const base = shot.resize({ width: 512, height: 512, quality: 'best' });
  fs.writeFileSync(PNG, base.toPNG());

  const entries = SIZES.map((size) => ({
    size,
    data: base.resize({ width: size, height: size, quality: 'best' }).toPNG(),
  }));

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + 16 * entries.length;
  entries.forEach((entry, i) => {
    const o = i * 16;
    dir.writeUInt8(entry.size >= 256 ? 0 : entry.size, o);
    dir.writeUInt8(entry.size >= 256 ? 0 : entry.size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(entry.data.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += entry.data.length;
  });
  fs.writeFileSync(ICO, Buffer.concat([header, dir, ...entries.map((e) => e.data)]));

  const check = nativeImage.createFromBuffer(fs.readFileSync(PNG));
  const bmp = check.toBitmap();
  const cornerAlpha = bmp[3];
  console.log(`[icon] png=${fs.statSync(PNG).size}B ico=${fs.statSync(ICO).size}B size=${check.getSize().width}x${check.getSize().height} cornerAlpha=${cornerAlpha}`);
  win.destroy();
  app.quit();
}).catch((err) => {
  console.error('[icon] failed:', err);
  app.exit(1);
});