import type { Cycle, Plan } from '../types';

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function formatNumber(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

/** ¥1,234.50；负数显示为 -¥1,234.50 */
export function formatMoney(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}¥${formatNumber(Math.abs(safe), decimals)}`;
}

export function formatPercent(part: number, total: number, digits = 0): string {
  if (!total || total <= 0) return '0%';
  return `${((part / total) * 100).toFixed(digits)}%`;
}

export function sumBy<T>(items: T[], getter: (item: T) => number): number {
  return items.reduce((sum, item) => sum + (Number.isFinite(getter(item)) ? getter(item) : 0), 0);
}

/** 解析用户输入的金额：允许千分位逗号与空格；非法返回 null */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[,，\s¥￥]/g, '');
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return roundMoney(value);
}

/** 把金额折算为月均（周：×52/12；季：÷3；年：÷12） */
export function monthlyEquivalent(amount: number, cycle: Cycle): number {
  switch (cycle) {
    case 'weekly':
      return (amount * 52) / 12;
    case 'monthly':
      return amount;
    case 'quarterly':
      return amount / 3;
    case 'yearly':
      return amount / 12;
  }
}

export function yearlyEquivalent(amount: number, cycle: Cycle): number {
  switch (cycle) {
    case 'weekly':
      return amount * 52;
    case 'monthly':
      return amount * 12;
    case 'quarterly':
      return amount * 4;
    case 'yearly':
      return amount;
  }
}

type PlanLike = Pick<Plan, 'amount' | 'cycle'>;

export function planMonthly(plan: PlanLike): number {
  return monthlyEquivalent(plan.amount, plan.cycle);
}

export function planYearly(plan: PlanLike): number {
  return yearlyEquivalent(plan.amount, plan.cycle);
}

export function signedMoney(value: number, kind: 'income' | 'outflow'): string {
  const abs = formatMoney(Math.abs(value));
  return kind === 'income' ? `+${abs}` : `-${abs}`;
}
