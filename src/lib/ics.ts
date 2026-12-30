import type { AppSettings, Plan } from '../types';
import { CYCLE_LABELS, PLAN_KINDS } from '../data/categories';
import { compactDate, fromDateKey, icsStampUtc, normalizeTime } from './date';
import { formatMoney } from './money';

/** iCalendar 文本转义：反斜杠、分号、逗号、换行 */
function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** RFC 5545 行折叠：按 UTF-8 字节不超过 75，续行以空格开头 */
function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const chunks: string[] = [];
  let current = '';
  for (const char of line) {
    if (encoder.encode(current + char).length > 74) {
      chunks.push(current);
      current = char;
    } else {
      current += char;
    }
  }
  if (current) chunks.push(current);
  return chunks.join('\r\n ');
}

function rruleFor(plan: Plan): string {
  const day = plan.anchorDay ?? fromDateKey(plan.nextDate).getDate();
  switch (plan.cycle) {
    case 'weekly':
      return 'FREQ=WEEKLY';
    case 'monthly':
      return `FREQ=MONTHLY;BYMONTHDAY=${day}`;
    case 'quarterly':
      return `FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=${day}`;
    case 'yearly':
      return 'FREQ=YEARLY';
  }
}

/**
 * 生成 .ics 日历：每个周期计划一个重复事件，开启提醒的附带 VALARM。
 * 事件开始时间使用设置里的 reminderTime（本地浮动时间，导入后按设备时区解释）。
 */
export function buildCalendarIcs(plans: Plan[], settings: AppSettings, now: Date = new Date()): string {
  const time = normalizeTime(settings.reminderTime).replace(':', '');
  const stamp = icsStampUtc(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Youyu Finance//Web Prototype//ZH-CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:有余 · 财务计划',
    'X-WR-CALDESC:由有余网页原型导出的周期计划与提醒',
  ];

  for (const plan of plans) {
    const meta = PLAN_KINDS[plan.kind];
    const start = `${compactDate(plan.nextDate)}T${time}00`;
    const summary = `【有余】${meta.calendarVerb}：${plan.name}`;
    const descriptionParts = [
      `金额：${formatMoney(plan.amount)}`,
      `周期：${CYCLE_LABELS[plan.cycle]}`,
      `下次日期：${plan.nextDate}`,
    ];
    if (plan.note) descriptionParts.push(`备注：${plan.note}`);
    descriptionParts.push('由「有余」网页原型导出；修改计划后请重新导出并导入日历。');

    lines.push('BEGIN:VEVENT');
    lines.push(foldLine(`UID:${plan.id}@youyu.local`));
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${start}`);
    lines.push(`RRULE:${rruleFor(plan)}`);
    lines.push(foldLine(`SUMMARY:${escapeText(summary)}`));
    lines.push(foldLine(`DESCRIPTION:${escapeText(descriptionParts.join('\n'))}`));
    lines.push('TRANSP:TRANSPARENT');
    if (plan.reminderEnabled) {
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(foldLine(`DESCRIPTION:${escapeText(`有余提醒：${meta.calendarVerb}「${plan.name}」 ${formatMoney(plan.amount)}`)}`));
      const trigger = plan.reminderDays > 0 ? `-P${plan.reminderDays}D` : 'PT0S';
      lines.push(`TRIGGER:${trigger}`);
      lines.push('END:VALARM');
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
