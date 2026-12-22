/**
 * 日期、字数、写作统计时长显示格式化
 * 服务需求：REQ-002、REQ-038、REQ-074；对应功能：FEAT-001、FEAT-018、FEAT-061；依据：ADR-0019
 */
export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const startOfDay = (dt: Date) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  if (diffDays === 0) return `今天 ${hm}`;
  if (diffDays === 1) return `昨天 ${hm}`;
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatFullDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatNumber(n: number): string {
  return Math.max(0, Math.round(Number(n) || 0)).toLocaleString('zh-CN');
}

export function formatWords(n: number): string {
  return `${formatNumber(n)} 字`;
}

/** 带正负号的净增减字数：新增显示 +N，删除显示 -N，零显示 0；负数由界面按 --danger 着色 */
export function formatSignedNumber(n: number): string {
  const v = Math.round(Number(n) || 0);
  if (v > 0) return `+${formatNumber(v)}`;
  if (v < 0) return `-${formatNumber(Math.abs(v))}`;
  return '0';
}

/** 写作时长：0/不足1分钟/分钟/小时分钟，不展示瞬时秒数以免造成焦虑 */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s <= 0) return '0 分钟';
  if (s < 60) return '不足 1 分钟';
  const totalMinutes = Math.floor(s / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return minutes > 0 ? `${hours} 小时 ${minutes} 分钟` : `${hours} 小时`;
  return `${minutes} 分钟`;
}

/** 写作统计日期标签：今天/昨天，其余显示 YYYY年M月D日 */
export function formatStatsDate(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return '今天';
  const parse = (key: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  };
  const d = parse(dateKey);
  const today = parse(todayKey);
  if (d && today) {
    const diff = Math.round(
      (new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() -
        new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) /
        86400000
    );
    if (diff === 1) return '昨天';
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }
  return dateKey || '—';
}

export function statusLabel(status: string): string {
  if (status === 'serializing') return '连载';
  if (status === 'paused') return '搁置';
  if (status === 'completed') return '完结';
  return status;
}

export function templateLabel(template: string): string {
  return template === 'short' ? '短篇单章模板' : '长篇分卷模板';
}

export function dayStamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}