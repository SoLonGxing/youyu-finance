import type { Plan, ReminderItem, ReminderLevel } from '../types';
import { daysUntil, dueRelativeLabel, formatMonthDay, todayKey } from './date';
import { formatMoney } from './money';

const NOTIFIED_KEY = 'youyu-finance:notified:v1';

export type NotifyPermission = NotificationPermission | 'unsupported';

/** 用于展示的到期等级：逾期/今天始终突出；未开启提醒的计划不进入 reminding */
export function getDueLevel(
  plan: Pick<Plan, 'reminderEnabled' | 'reminderDays'>,
  daysLeft: number,
): ReminderLevel {
  if (daysLeft < 0) return 'overdue';
  if (daysLeft === 0) return 'today';
  if (plan.reminderEnabled && daysLeft <= plan.reminderDays) return 'reminding';
  return 'upcoming';
}

/** 进入提醒窗口（含逾期）且开启提醒的计划，按紧急程度排序 */
export function getReminderItems(plans: Plan[], today: string = todayKey()): ReminderItem[] {
  return plans
    .filter((plan) => plan.reminderEnabled)
    .map((plan) => {
      const daysLeft = daysUntil(plan.nextDate, today);
      return { plan, daysLeft, level: getDueLevel(plan, daysLeft) };
    })
    .filter((item) => item.daysLeft <= item.plan.reminderDays)
    .sort(
      (a, b) =>
        a.daysLeft - b.daysLeft ||
        a.plan.nextDate.localeCompare(b.plan.nextDate) ||
        a.plan.name.localeCompare(b.plan.name, 'zh-CN'),
    );
}

/** 同一计划 + 同一期 + 同一提前天数只通知一次 */
export function reminderKey(plan: Pick<Plan, 'id' | 'nextDate' | 'reminderDays'>): string {
  return `${plan.id}|${plan.nextDate}|${plan.reminderDays}`;
}

export function reminderNotificationBody(item: ReminderItem): string {
  const plan = item.plan;
  return `${formatMonthDay(plan.nextDate)} · ${dueRelativeLabel(item.daysLeft)}，金额 ${formatMoney(plan.amount)}`;
}

export function getNotifyPermission(): NotifyPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestNotifyPermission(): Promise<NotifyPermission> {
  if (getNotifyPermission() === 'unsupported') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return getNotifyPermission();
  }
}

export function loadNotifiedKeys(): Set<string> {
  try {
    const raw = window.localStorage.getItem(NOTIFIED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []);
  } catch {
    return new Set();
  }
}

export function saveNotifiedKeys(keys: Set<string>): void {
  try {
    // 只保留最近 400 条，避免无限增长
    const list = Array.from(keys).slice(-400);
    window.localStorage.setItem(NOTIFIED_KEY, JSON.stringify(list));
  } catch {
    // 忽略存储失败，下次最多重复通知一次
  }
}

export function clearNotifiedKeys(): void {
  try {
    window.localStorage.removeItem(NOTIFIED_KEY);
  } catch {
    // ignore
  }
}
