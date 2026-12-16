/**
 * 预加载脚本：通过 contextBridge 暴露受限 IPC 入口
 * 服务需求：REQ-054；对应功能：FEAT-043；依据：ADR-0002（前后端职责边界）
 */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wenhuo', {
  invoke: (channel, payload) => ipcRenderer.invoke(channel, payload),
  saveChapterSync: (payload) => ipcRenderer.sendSync('chapter:save-sync', payload),
  platform: process.platform,
});