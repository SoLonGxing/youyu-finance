import { useState } from 'react';
import type { FormEvent } from 'react';
import { BellRing, CalendarClock, ChevronDown, Landmark } from 'lucide-react';
import type { Cycle, Plan, PlanKind } from '../types';
import { useApp } from '../context/AppContext';
import {
  CYCLE_DESCRIPTIONS,
  CYCLE_LABELS,
  CYCLE_ORDER,
  PLAN_KINDS,
  PLAN_KIND_ORDER,
  REMINDER_DAY_OPTIONS,
} from '../data/categories';
import { addDaysKey, formatMonthDay, isValidDateKey, nextDateForDay } from '../lib/date';
import { parseAmount } from '../lib/money';
import { Modal } from './Modal';
import { Switch, type ToneStyle } from './ui';

interface FormErrors {
  name?: string;
  amount?: string;
  nextDate?: string;
  linkedLiabilityId?: string;
}

const NAME_PLACEHOLDERS: Record<PlanKind, string> = {
  expense: '例如：房租、物业费、会员费',
  repayment: '例如：住房贷款还款、信用卡还款',
  investment: '例如：指数基金定投、黄金积存',
  income: '例如：工资、房租收入、利息',
  other: '例如：年度体检、续保事项',
};

export function PlanFormModal({
  plan,
  presetKind,
  presetLiabilityId,
  onClose,
}: {
  plan?: Plan;
  presetKind?: PlanKind;
  presetLiabilityId?: string;
  onClose: () => void;
}) {
  const { data, today, savePlan } = useApp();
  const isEdit = Boolean(plan);

  const presetLiability = !plan && presetLiabilityId
    ? data.liabilities.find((item) => item.id === presetLiabilityId)
    : undefined;
  const initialKind: PlanKind = plan?.kind ?? presetKind ?? 'expense';
  const initialNextDate = plan?.nextDate
    ?? (presetLiability ? nextDateForDay(presetLiability.dueDay, today) : addDaysKey(today, 3));
  const initialLinkedId = plan?.linkedLiabilityId ?? presetLiabilityId ?? '';
  const linkedExists = data.liabilities.some((item) => item.id === initialLinkedId);

  const [kind, setKind] = useState<PlanKind>(initialKind);
  const [name, setName] = useState(
    plan?.name ?? (presetLiability ? `${presetLiability.name}还款` : ''),
  );
  const [amount, setAmount] = useState(
    plan
      ? String(plan.amount)
      : presetLiability && presetLiability.monthlyPayment > 0
        ? String(presetLiability.monthlyPayment)
        : '',
  );
  const [cycle, setCycle] = useState<Cycle>(plan?.cycle ?? (presetLiability ? 'monthly' : 'monthly'));
  const [nextDate, setNextDate] = useState(initialNextDate);
  const [reminderEnabled, setReminderEnabled] = useState(plan?.reminderEnabled ?? true);
  const [reminderDays, setReminderDays] = useState(
    plan?.reminderDays ?? data.settings.defaultReminderDays,
  );
  const [linkedLiabilityId, setLinkedLiabilityId] = useState(linkedExists ? initialLinkedId : '');
  const [note, setNote] = useState(plan?.note ?? (presetLiability ? '由负债自动生成' : ''));
  const [errors, setErrors] = useState<FormErrors>({});

  const hasOtherLinkedPlan = (liabilityId: string) =>
    data.plans.some((item) => item.linkedLiabilityId === liabilityId && item.id !== plan?.id);

  const handleLinkedLiabilityChange = (nextId: string) => {
    setLinkedLiabilityId(nextId);
    if (errors.linkedLiabilityId) setErrors((prev) => ({ ...prev, linkedLiabilityId: undefined }));
    const target = data.liabilities.find((item) => item.id === nextId);
    if (!target) return;
    setName(`${target.name}还款`);
    if (target.monthlyPayment > 0) setAmount(String(target.monthlyPayment));
    setCycle('monthly');
    setNextDate(nextDateForDay(target.dueDay, today));
    if (!note.trim() || note === '由负债生成，每月自动还款' || note === '由负债自动生成') {
      setNote('由负债自动生成');
    }
  };

  const dayOptions = Array.from(new Set([...REMINDER_DAY_OPTIONS, reminderDays])).sort(
    (a, b) => a - b,
  );

  const reminderPreview = (() => {
    if (!reminderEnabled || !isValidDateKey(nextDate)) return '';
    if (reminderDays <= 0) return `将在 ${formatMonthDay(nextDate)} 当天提醒`;
    return `将从 ${formatMonthDay(addDaysKey(nextDate, -reminderDays))} 开始提醒，比计划日期提前 ${reminderDays} 天`;
  })();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const trimmedName = name.trim();
    const parsedAmount = parseAmount(amount);

    if (!trimmedName) nextErrors.name = '请填写计划名称';
    if (parsedAmount === null || parsedAmount <= 0) nextErrors.amount = '请输入大于 0 的金额';
    if (!isValidDateKey(nextDate)) nextErrors.nextDate = '请选择正确的下次日期';
    if (kind === 'repayment') {
      const target = data.liabilities.find((item) => item.id === linkedLiabilityId);
      if (!target) {
        nextErrors.linkedLiabilityId =
          data.liabilities.length > 0
            ? '请选择要关联的负债'
            : '还没有负债记录，请先到「负债」页添加';
      } else if (hasOtherLinkedPlan(target.id)) {
        nextErrors.linkedLiabilityId = `「${target.name}」已有还款计划，请直接编辑原计划，避免重复`;
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || parsedAmount === null) return;

    savePlan(
      {
        name: trimmedName,
        kind,
        amount: parsedAmount,
        cycle,
        nextDate,
        reminderEnabled,
        reminderDays,
        linkedLiabilityId: kind === 'repayment' && linkedLiabilityId ? linkedLiabilityId : null,
        note: note.trim(),
      },
      plan?.id,
    );
    onClose();
  };

  return (
    <Modal
      title={isEdit ? '编辑周期计划' : '添加周期计划'}
      subtitle="支出、还款、定投、收入，都可以按周期自动提醒"
      icon={<CalendarClock size={20} />}
      size="lg"
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="field">
            <span className="field-label">计划类型</span>
            <div className="choice-grid cols-5">
              {PLAN_KIND_ORDER.map((key) => {
                const meta = PLAN_KINDS[key];
                const Icon = meta.icon;
                const selected = kind === key;
                const style: ToneStyle = { '--tone': meta.color, '--tone-soft': meta.soft };
                return (
                  <button
                    key={key}
                    type="button"
                    className={`choice ${selected ? 'selected' : ''}`}
                    style={style}
                    onClick={() => {
                      setKind(key);
                      if (errors.linkedLiabilityId) {
                        setErrors((prev) => ({ ...prev, linkedLiabilityId: undefined }));
                      }
                    }}
                    aria-pressed={selected}
                  >
                    <Icon className="choice-icon" size={18} strokeWidth={2} />
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="plan-name">
              计划名称
            </label>
            <input
              id="plan-name"
              className={`input ${errors.name ? 'has-error' : ''}`}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder={NAME_PLACEHOLDERS[kind]}
              maxLength={30}
              autoFocus
              autoComplete="off"
            />
            {errors.name ? <p className="field-error">{errors.name}</p> : null}
          </div>

          <div className="form-grid two">
            <div className="field">
              <label className="field-label" htmlFor="plan-amount">
                金额
              </label>
              <div className="input-affix">
                <span>¥</span>
                <input
                  id="plan-amount"
                  className={`input ${errors.amount ? 'has-error' : ''}`}
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                />
              </div>
              {errors.amount ? <p className="field-error">{errors.amount}</p> : null}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="plan-date">
                下次日期
              </label>
              <input
                id="plan-date"
                type="date"
                className={`input ${errors.nextDate ? 'has-error' : ''}`}
                value={nextDate}
                onChange={(event) => {
                  setNextDate(event.target.value);
                  if (errors.nextDate) setErrors((prev) => ({ ...prev, nextDate: undefined }));
                }}
              />
              {errors.nextDate ? <p className="field-error">{errors.nextDate}</p> : null}
            </div>
          </div>

          <div className="field">
            <span className="field-label">重复周期</span>
            <div className="segmented" role="group" aria-label="重复周期">
              {CYCLE_ORDER.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={cycle === item ? 'active' : ''}
                  onClick={() => setCycle(item)}
                  aria-pressed={cycle === item}
                >
                  {CYCLE_LABELS[item]}
                </button>
              ))}
            </div>
            <p className="field-hint">
              {CYCLE_DESCRIPTIONS[cycle]}。标记执行后下次日期自动顺延；遇到小月会落到月末，不会跑偏。
            </p>
          </div>

          {kind === 'repayment' ? (
            <div className="field">
              <label className="field-label" htmlFor="plan-liability">
                关联负债
                <span className="field-required">必填</span>
              </label>
              {data.liabilities.length > 0 ? (
                <>
                  <div className="select-wrap select-block">
                    <Landmark size={15} />
                    <select
                      id="plan-liability"
                      className="select"
                      value={linkedLiabilityId}
                      onChange={(event) => handleLinkedLiabilityChange(event.target.value)}
                    >
                      <option value="">请选择要关联的负债</option>
                      {data.liabilities.map((item) => {
                        const taken = hasOtherLinkedPlan(item.id);
                        return (
                          <option key={item.id} value={item.id} disabled={taken}>
                            {item.name}（{item.creditor}）{taken ? ' · 已有还款计划' : ''}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown size={15} className="select-chevron" />
                  </div>
                  <p className="field-hint">
                    每个负债对应一条还款计划，避免与计划支出重复；修改负债的名称、月供或还款日会同步到这里，标记还款时自动扣减负债余额。
                  </p>
                </>
              ) : (
                <p className="field-hint">
                  还没有负债记录。请先到「负债」页添加负债，还款计划会随负债自动生成；普通固定支出请选择「支出」类型。
                </p>
              )}
              {errors.linkedLiabilityId ? (
                <p className="field-error">{errors.linkedLiabilityId}</p>
              ) : null}
            </div>
          ) : null}

          <div className="reminder-box">
            <div className="reminder-head">
              <span className="reminder-head-icon" aria-hidden="true">
                <BellRing size={18} />
              </span>
              <div className="reminder-head-text">
                <strong>到期提醒</strong>
                <span>应用内提醒中心、浏览器通知与导出的日历都会使用这个设置</span>
              </div>
              <Switch checked={reminderEnabled} onChange={setReminderEnabled} label="开启到期提醒" />
            </div>
            {reminderEnabled ? (
              <div className="reminder-options">
                <span className="reminder-options-label">提前</span>
                <div className="chip-wrap">
                  {dayOptions.map((days) => (
                    <button
                      key={days}
                      type="button"
                      className={`chip chip-sm ${reminderDays === days ? 'active' : ''}`}
                      onClick={() => setReminderDays(days)}
                      aria-pressed={reminderDays === days}
                    >
                      {days === 0 ? '当天' : `${days} 天`}
                    </button>
                  ))}
                </div>
                <p className="reminder-preview">{reminderPreview}</p>
              </div>
            ) : (
              <p className="reminder-off-hint">
                已关闭提醒：计划仍会显示在总览和列表中，但不会进入提醒中心。
              </p>
            )}
          </div>

          <div className="field field-last">
            <label className="field-label" htmlFor="plan-note">
              备注
              <span className="field-optional">选填</span>
            </label>
            <input
              id="plan-note"
              className="input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="例如：扣款账户、保单号或还款方式"
              maxLength={80}
              autoComplete="off"
            />
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary">
            {isEdit ? '保存修改' : '添加计划'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
