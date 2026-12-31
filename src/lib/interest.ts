import {
  DEFAULT_MATURITY_DATE,
  daysBetweenKeys,
  fromDateKey,
  isValidDateKey,
  toDateKey,
} from './date';
import { roundMoney } from './money';

export interface TermDetail {
  /** 完整自然月数（按月对月、日对日） */
  months: number;
  /** 月对月之后剩余的天数 */
  extraDays: number;
  /** 折算年数 = months / 12 + extraDays / 365 */
  years: number;
}

export interface SimpleInterestResult {
  /** 到期利息/收益（元，四舍五入到分） */
  interest: number;
  term: TermDetail;
}

function addMonthsKeepingDay(start: Date, months: number): Date {
  const target = new Date(start.getFullYear(), start.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(start.getDate(), lastDay));
}

/** 计算 [startKey, endKey) 的存期；无到期日 / 无效日期 / 到期日不晚于开始日返回 null */
export function termDetailBetween(startKey: string, endKey: string): TermDetail | null {
  if (!isValidDateKey(startKey) || !isValidDateKey(endKey)) return null;
  if (endKey >= DEFAULT_MATURITY_DATE) return null;
  const start = fromDateKey(startKey);
  const end = fromDateKey(endKey);
  if (end.getTime() <= start.getTime()) return null;

  let months =
    (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  while (months > 0 && addMonthsKeepingDay(start, months).getTime() > end.getTime()) {
    months -= 1;
  }
  while (addMonthsKeepingDay(start, months + 1).getTime() <= end.getTime()) {
    months += 1;
  }
  const anchorKey = toDateKey(addMonthsKeepingDay(start, months));
  const extraDays = Math.max(0, daysBetweenKeys(anchorKey, endKey));
  const years = months / 12 + extraDays / 365;
  if (years <= 0) return null;
  return { months, extraDays, years };
}

/** 存期（按整月）展示：3 个月 / 1 年 / 3 年 */
export function formatTermMonths(months: number): string {
  const safe = Math.max(0, Math.round(months));
  if (safe === 0) return '未选择';
  if (safe % 12 === 0) return `${safe / 12} 年`;
  return `${safe} 个月`;
}

/** 存期展示：3 年 / 1 年 6 个月 / 90 天 */
export function formatTermLabel(term: TermDetail): string {
  const years = Math.floor(term.months / 12);
  const restMonths = term.months % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} 年`);
  if (restMonths > 0) parts.push(`${restMonths} 个月`);
  if (term.extraDays > 0) parts.push(`${term.extraDays} 天`);
  return parts.join(' ') || '0 天';
}

/** 单利估算：本金 × 年利率(%) × 存期（年） */
export function calcSimpleInterest(
  principal: number,
  annualRatePercent: number,
  startKey: string,
  endKey: string,
): SimpleInterestResult | null {
  if (!Number.isFinite(principal) || principal <= 0) return null;
  if (!Number.isFinite(annualRatePercent) || annualRatePercent <= 0) return null;
  const term = termDetailBetween(startKey, endKey);
  if (!term) return null;
  const interest = roundMoney(principal * (annualRatePercent / 100) * term.years);
  return { interest, term };
}
