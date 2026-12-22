/**
 * 预加载脚本：通过 contextBridge 暴露受限 IPC 入口
 * 服务需求：REQ-054、REQ-064、REQ-065、REQ-066、REQ-067、REQ-069、REQ-074；对应功能：FEAT-043、FEAT-051、FEAT-052、FEAT-053、FEAT-054、FEAT-056、FEAT-061；依据：ADR-0002（前后端职责边界）、ADR-0007、ADR-0008、ADR-0009、ADR-0012、ADR-0019
 */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wenhuo', {
  invoke: (channel, payload) => ipcRenderer.invoke(channel, payload),
  saveChapterSync: (payload) => ipcRenderer.sendSync('chapter:save-sync', payload),
  saveOutlineSync: (payload) => ipcRenderer.sendSync('chapter:outline-save-sync', payload),
  saveVolumeOutlineSync: (payload) => ipcRenderer.sendSync('volume:outline-save-sync', payload),
  addWritingSecondsSync: (seconds) => ipcRenderer.sendSync('stats:addSecondsSync', { seconds }),
  platform: process.platform,
});