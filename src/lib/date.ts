export const DAY_MS = 86_400_000;

/** 活期等没有到期日的产品使用的默认到期日 */
export const DEFAULT_MATURITY_DATE = '9999-12-31';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;
const WEEKDAYS_FULL = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 把 Date 转成本地日期字符串 YYYY-MM-DD（避免 toISOString 的 UTC 跨日问题） */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = fromDateKey(key);
  return !Number.isNaN(d.getTime()) && toDateKey(d) === key;
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** to - from 的自然日差（用 UTC 中午避免夏令时误差） */
export function daysBetweenKeys(from: string, to: string): number {
  const a = fromDateKey(from);
  const b = fromDateKey(to);
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / DAY_MS);
}

export function daysUntil(key: string, from: string = todayKey()): number {
  return daysBetweenKeys(from, key);
}

export function addDaysKey(key: string, days: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function addMonthsClamped(key: string, months: number, anchorDay?: number | null): string {
  const base = fromDateKey(key);
  const anchor = anchorDay && anchorDay >= 1 ? anchorDay : base.getDate();
  const targetFirst = new Date(base.getFullYear(), base.getMonth() + months, 1);
  const day = Math.min(anchor, daysInMonth(targetFirst.getFullYear(), targetFirst.getMonth()));
  return toDateKey(new Date(targetFirst.getFullYear(), targetFirst.getMonth(), day));
}

/** 给日期加减自然月（按原日号钳制到目标月最后一天，如 3/31 − 1 月 → 2/28） */
export function addMonthsKey(key: string, months: number): string {
  return addMonthsClamped(key, months);
}

/** 按周期顺延一次。月/季/年用 anchorDay 钳制月末（1/31 → 2/28 → 3/31） */
export function advanceDueDate(key: string, cycle: 'weekly' | 'monthly' | 'quarterly' | 'yearly', anchorDay?: number | null): string {
  switch (cycle) {
    case 'weekly':
      return addDaysKey(key, 7);
    case 'monthly':
      return addMonthsClamped(key, 1, anchorDay);
    case 'quarterly':
      return addMonthsClamped(key, 3, anchorDay);
    case 'yearly':
      return addMonthsClamped(key, 12, anchorDay);
  }
}

/**
 * 标记本期已执行后，求下一次日期。
 * 顺延后若仍 <= 今天（例如逾期了不止一期），继续顺延到未来。
 */
export function nextDueAfterPayment(
  dueDate: string,
  cycle: 'weekly' | 'monthly' | 'quarterly' | 'yearly',
  anchorDay?: number | null,
  from: string = todayKey(),
): string {
  let next = advanceDueDate(dueDate, cycle, anchorDay);
  let guard = 0;
  while (daysBetweenKeys(from, next) <= 0 && guard < 2000) {
    next = advanceDueDate(next, cycle, anchorDay);
    guard += 1;
  }
  return next;
}

/** 最近一个「每月 dueDay 日」（含今天）；若本月该日已过，则取下一月 */
export function nextDateForDay(dueDay: number, from: string = todayKey()): string {
  const base = fromDateKey(from);
  const day = Math.max(1, Math.min(31, Math.round(dueDay)));
  const thisMonthDay = Math.min(day, daysInMonth(base.getFullYear(), base.getMonth()));
  const thisMonth = toDateKey(new Date(base.getFullYear(), base.getMonth(), thisMonthDay));
  if (daysBetweenKeys(from, thisMonth) >= 0) return thisMonth;
  const nextFirst = new Date(base.getFullYear(), base.getMonth() + 1, 1);
  const nextDay = Math.min(day, daysInMonth(nextFirst.getFullYear(), nextFirst.getMonth()));
  return toDateKey(new Date(nextFirst.getFullYear(), nextFirst.getMonth(), nextDay));
}

/** 到期日展示：YYYY-MM-DD → YYYY/MM/DD；无效值回退 9999/12/31 */
export function formatSlashDate(key: string): string {
  const safe = isValidDateKey(key) ? key : DEFAULT_MATURITY_DATE;
  return safe.replace(/-/g, '/');
}

export function formatMonthDay(key: string): string {
  const d = fromDateKey(key);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatMonthDayWithWeek(key: string): string {
  const d = fromDateKey(key);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAYS[d.getDay()]}`;
}

export function formatFullDate(key: string): string {
  const d = fromDateKey(key);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAYS_FULL[d.getDay()]}`;
}

export function formatDateFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatMonthDayFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 用于流水列表的日期分组标题 */
export function dateGroupLabel(key: string, today: string = todayKey()): string {
  const diff = daysBetweenKeys(key, today);
  const d = fromDateKey(key);
  const weekday = WEEKDAYS[d.getDay()];
  const currentYear = fromDateKey(today).getFullYear();
  const yearPrefix = d.getFullYear() === currentYear ? '' : `${d.getFullYear()}年`;
  if (diff === 0) return `今天 · ${d.getMonth() + 1}月${d.getDate()}日 ${weekday}`;
  if (diff === 1) return `昨天 · ${d.getMonth() + 1}月${d.getDate()}日 ${weekday}`;
  return `${yearPrefix}${d.getMonth() + 1}月${d.getDate()}日 ${weekday}`;
}

export function isSameMonth(dateKey: string, refKey: string = todayKey()): boolean {
  return dateKey.slice(0, 7) === refKey.slice(0, 7);
}

export function dueRelativeLabel(daysLeft: number): string {
  if (daysLeft < 0) return `已逾期 ${Math.abs(daysLeft)} 天`;
  if (daysLeft === 0) return '今天到期';
  if (daysLeft === 1) return '明天到期';
  return `${daysLeft} 天后`;
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 5) return '夜深了';
  if (h < 9) return '早上好';
  if (h < 12) return '上午好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

/** 导出 YYYYMMDD（用于 .ics 的 DATE 值） */
export function compactDate(key: string): string {
  return key.replace(/-/g, '');
}

/** 导出 YYYYMMDDTHHMMSSZ（UTC） */
export function icsStampUtc(date: Date = new Date()): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/** 把 HH:mm 规范化为合法值，非法则回退 09:00 */
export function normalizeTime(time: string): string {
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return time;
  return '09:00';
}
