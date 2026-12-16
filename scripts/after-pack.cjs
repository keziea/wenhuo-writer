/**
 * 服务需求：REQ-050、REQ-054；对应功能：FEAT-040、FEAT-043
 * 打包裁剪：sql.js 仅保留主进程运行所需的 sql-wasm.js 与 sql-wasm.wasm，
 * 移除 asm.js、调试构建、worker 与压缩包等无关文件，缩小安装包与免安装目录体积。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const KEEP = new Set(['sql-wasm.js', 'sql-wasm.wasm']);

module.exports = async function afterPack(context) {
  const distDir = path.join(
    context.appOutDir,
    'resources',
    'app.asar.unpacked',
    'node_modules',
    'sql.js',
    'dist'
  );
  if (!fs.existsSync(distDir)) {
    throw new Error(`[after-pack] 找不到需要裁剪的 sql.js 目录：${distDir}`);
  }
  const kept = new Set();
  for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
    if (entry.isFile() && KEEP.has(entry.name)) {
      kept.add(entry.name);
      continue;
    }
    fs.rmSync(path.join(distDir, entry.name), { recursive: true, force: true });
  }
  for (const name of KEEP) {
    if (!kept.has(name)) {
      throw new Error(`[after-pack] sql.js 裁剪后缺少运行文件：${name}`);
    }
  }
};