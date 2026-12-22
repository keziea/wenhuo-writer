/**
 * 本机写作统计台账：按自然日记录净写字数与写作时长，并维护书稿总字数的对齐基线
 * 数据只保存在 <userData>/writing-stats.json，不写入书稿目录、sqlite、备份或完整数据包。
 * 服务需求：REQ-074；对应功能：FEAT-061；依据：ADR-0019
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { atomicWriteFile } = require('./db.cjs');

const STATS_VERSION = 1;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAILY_DAYS = 3660;
const MAX_WORDS_ABS = 1000000000;
const MAX_SECONDS_PER_DAY = 86400;
const MAX_SECONDS_PER_ADD = 6 * 3600;

function pad2(n) {
  return String(n).padStart(2, '0');
}

/** 本机自然日键：YYYY-MM-DD（按主进程所在时区） */
function localDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return localDateKey(new Date());
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toInt(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(n);
}

function clampWords(value) {
  return Math.max(-MAX_WORDS_ABS, Math.min(MAX_WORDS_ABS, toInt(value, 0)));
}

function clampSeconds(value) {
  return Math.max(0, Math.min(MAX_SECONDS_PER_DAY, toInt(value, 0)));
}

function emptyData() {
  return { version: STATS_VERSION, knownTotal: null, daily: {} };
}

function normalizeData(raw) {
  const out = emptyData();
  if (!raw || typeof raw !== 'object') return out;
  if (raw.knownTotal !== null && raw.knownTotal !== undefined && Number.isFinite(Number(raw.knownTotal))) {
    out.knownTotal = Math.max(0, toInt(raw.knownTotal, 0));
  }
  const daily = raw.daily && typeof raw.daily === 'object' && !Array.isArray(raw.daily) ? raw.daily : {};
  const keys = Object.keys(daily).filter((key) => DATE_KEY_RE.test(key)).sort();
  const keep = keys.slice(-MAX_DAILY_DAYS);
  for (const key of keep) {
    const item = daily[key] && typeof daily[key] === 'object' ? daily[key] : {};
    out.daily[key] = {
      words: clampWords(item.words),
      seconds: clampSeconds(item.seconds),
    };
  }
  return out;
}

class WritingStatsStore {
  constructor({ userDataDir }) {
    if (!userDataDir) throw new Error('缺少 userDataDir');
    this.userDataDir = userDataDir;
    this.file = path.join(userDataDir, 'writing-stats.json');
    this.data = null;
  }

  _load() {
    if (this.data) return this.data;
    let parsed = null;
    try {
      if (fs.existsSync(this.file)) parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch (err) {
      console.warn('[stats] 写作统计文件无法读取，将重新建立台账：', err && err.message ? err.message : err);
    }
    this.data = normalizeData(parsed);
    return this.data;
  }

  _save() {
    try {
      fs.mkdirSync(this.userDataDir, { recursive: true });
      const data = this._ensureLoaded();
      atomicWriteFile(this.file, JSON.stringify({ version: STATS_VERSION, knownTotal: data.knownTotal, daily: data.daily }, null, 2));
    } catch (err) {
      // 统计只作辅助记录，写盘失败不能让正文保存、开书等主链路失败
      console.warn('[stats] 写作统计写盘失败：', err && err.message ? err.message : err);
    }
  }

  _ensureLoaded() {
    return this.data || this._load();
  }

  _day(dateKey, create = false) {
    const data = this._ensureLoaded();
    if (!data.daily[dateKey] && create) data.daily[dateKey] = { words: 0, seconds: 0 };
    return data.daily[dateKey] || { words: 0, seconds: 0 };
  }

  /**
   * 与当前全部书稿的实际正文字数对齐：
   * - 首次运行只记录基线，不把已有书稿字数算作当日新增；
   * - 之后任何增删（写正文、删文字、删章/卷、删书、恢复、导入等）都按总字数差量计入当日净写字数；
   * - 删除使总字数减少时，当日净写字数同步减少（可为负数）。
   */
  reconcileTotal(liveTotal, dateKey = localDateKey()) {
    const data = this._ensureLoaded();
    const total = Math.max(0, toInt(liveTotal, 0));
    if (data.knownTotal === null) {
      data.knownTotal = total;
      this._save();
      return { delta: 0, initialized: true, total };
    }
    const delta = total - data.knownTotal;
    if (delta === 0) return { delta: 0, initialized: false, total };
    const entry = this._day(dateKey, true);
    entry.words = clampWords(entry.words + delta);
    data.knownTotal = total;
    this._save();
    return { delta, initialized: false, total };
  }

  addWords(delta, dateKey = localDateKey()) {
    const add = clampWords(delta);
    if (!add) return this._day(dateKey);
    const entry = this._day(dateKey, true);
    entry.words = clampWords(entry.words + add);
    this._save();
    return { ...entry };
  }

  addSeconds(seconds, dateKey = localDateKey()) {
    const add = Math.max(0, Math.min(MAX_SECONDS_PER_ADD, toInt(seconds, 0)));
    if (!add) return this._day(dateKey);
    const entry = this._day(dateKey, true);
    entry.seconds = clampSeconds(entry.seconds + add);
    this._save();
    return { ...entry };
  }

  /** V1.9.0 旧版本机 localStorage 今日字数迁移：仅当日尚无记录且总字数基线已建立时写入一次 */
  seedDayIfEmpty(words, dateKey = localDateKey()) {
    const add = Math.max(0, clampWords(words));
    if (!add) return { ...this._day(dateKey) };
    const data = this._ensureLoaded();
    if (data.daily[dateKey]) return { ...data.daily[dateKey] };
    const entry = this._day(dateKey, true);
    entry.words = add;
    this._save();
    return { ...entry };
  }

  getDay(dateKey = localDateKey()) {
    const entry = this._day(dateKey);
    return { date: dateKey, words: entry.words, seconds: entry.seconds };
  }

  getDailyList() {
    const data = this._ensureLoaded();
    return Object.keys(data.daily)
      .sort()
      .reverse()
      .map((date) => ({ date, words: clampWords(data.daily[date].words), seconds: clampSeconds(data.daily[date].seconds) }));
  }
}

module.exports = { WritingStatsStore, localDateKey, STATS_VERSION, MAX_DAILY_DAYS };