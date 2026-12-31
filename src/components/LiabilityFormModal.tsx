import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Liability, LiabilityCategory } from '../types';
import { useApp } from '../context/AppContext';
import {
  CREDITOR_SUGGESTIONS,
  LIABILITY_CATEGORIES,
  LIABILITY_CATEGORY_ORDER,
} from '../data/categories';
import { parseAmount, roundMoney } from '../lib/money';
import { Modal } from './Modal';
import { SheetRow, SheetSection } from './SheetForm';

interface FormErrors {
  name?: string;
  creditor?: string;
  balance?: string;
  monthlyPayment?: string;
  dueDay?: string;
}

export function LiabilityFormModal({
  liability,
  onClose,
}: {
  liability?: Liability;
  onClose: () => void;
}) {
  const { data, saveLiability, requestConfirm } = useApp();
  const isEdit = Boolean(liability);
  const formId = useId();

  const [name, setName] = useState(liability?.name ?? '');
  const [category, setCategory] = useState<LiabilityCategory>(liability?.category ?? 'mortgage');
  const [creditor, setCreditor] = useState(liability?.creditor ?? '');
  const [balance, setBalance] = useState(liability ? String(liability.balance) : '');
  const [monthlyPayment, setMonthlyPayment] = useState(
    liability ? String(liability.monthlyPayment) : '',
  );
  const [dueDay, setDueDay] = useState(liability ? String(liability.dueDay) : '10');
  const [note, setNote] = useState(liability?.note ?? '');
  const [createPlan, setCreatePlan] = useState(true);
  const [errors, setErrors] = useState<FormErrors>({});

  const CategoryIcon = LIABILITY_CATEGORIES[category].icon;
  const creditorOptions = Array.from(
    new Set([...CREDITOR_SUGGESTIONS, ...data.liabilities.map((item) => item.creditor)]),
  ).filter(Boolean);
  const parsedMonthlyForCheckbox = parseAmount(monthlyPayment);
  const showPlanOption = !isEdit && parsedMonthlyForCheckbox !== null && parsedMonthlyForCheckbox > 0;
  const linkedPlans = liability
    ? data.plans.filter((plan) => plan.linkedLiabilityId === liability.id)
    : [];

  const clearError = (key: keyof FormErrors) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const trimmedName = name.trim();
    const trimmedCreditor = creditor.trim();
    const parsedBalance = parseAmount(balance);
    const parsedMonthly = monthlyPayment.trim() === '' ? 0 : parseAmount(monthlyPayment);
    const dayNumber = Number(dueDay);

    if (!trimmedName) nextErrors.name = '请填写负债名称';
    if (!trimmedCreditor) nextErrors.creditor = '请填写债权方或机构';
    if (parsedBalance === null || parsedBalance < 0) {
      nextErrors.balance = '请输入不小于 0 的正确金额';
    }
    if (parsedMonthly === null || parsedMonthly < 0) {
      nextErrors.monthlyPayment = '请输入正确的每月还款额（没有可留空）';
    }
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) {
      nextErrors.dueDay = '还款日应为 1–31 的整数';
    }

    setErrors(nextErrors);
    if (
      Object.keys(nextErrors).length > 0 ||
      parsedBalance === null ||
      parsedMonthly === null ||
      !Number.isInteger(dayNumber)
    ) {
      return;
    }

    const payload = {
      name: trimmedName,
      category,
      creditor: trimmedCreditor,
      balance: parsedBalance,
      monthlyPayment: roundMoney(parsedMonthly),
      dueDay: dayNumber,
      note: note.trim(),
      createPlan,
    };

    // 编辑负债把月供改为 0 且存在关联还款计划时，先确认是否停用该计划
    if (liability && linkedPlans.length > 0 && payload.monthlyPayment <= 0) {
      requestConfirm({
        title: '停用关联的还款计划？',
        description: `月供改为 0 后，关联的还款计划「${linkedPlans[0].name}」将一并删除（历史流水继续保留）。之后仍可在负债页重新生成。`,
        confirmLabel: '停用并保存',
        tone: 'danger',
        onConfirm: () => {
          saveLiability(payload, liability.id);
          onClose();
        },
      });
      return;
    }

    saveLiability(payload, liability?.id);
    onClose();
  };

  return (
    <Modal
      variant="sheet"
      title={isEdit ? '编辑负债' : '添加负债'}
      formId={formId}
      submitLabel="保存"
      onClose={onClose}
    >
      <form id={formId} className="sheet-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body">
          <SheetSection title="基本信息">
            <SheetRow label="负债名称" htmlFor="liability-name" error={errors.name}>
              <input
                id="liability-name"
                className="sheet-input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  clearError('name');
                }}
                placeholder="例如：住房贷款"
                maxLength={30}
                autoFocus
                autoComplete="off"
              />
            </SheetRow>

            <SheetRow label="负债类别" htmlFor="liability-category">
              <div className="sheet-select-wrap">
                <CategoryIcon size={17} className="sheet-select-icon" aria-hidden="true" />
                <select
                  id="liability-category"
                  className="sheet-select"
                  value={category}
                  onChange={(event) => setCategory(event.target.value as LiabilityCategory)}
                >
                  {LIABILITY_CATEGORY_ORDER.map((key) => (
                    <option key={key} value={key}>
                      {LIABILITY_CATEGORIES[key].label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="sheet-select-chevron" aria-hidden="true" />
              </div>
            </SheetRow>

            <SheetRow label="债权方 / 机构" htmlFor="liability-creditor" error={errors.creditor}>
              <input
                id="liability-creditor"
                className="sheet-input"
                value={creditor}
                onChange={(event) => {
                  setCreditor(event.target.value);
                  clearError('creditor');
                }}
                placeholder="例如：招商银行"
                maxLength={30}
                list="liability-creditor-options"
                autoComplete="off"
              />
            </SheetRow>
          </SheetSection>

          <datalist id="liability-creditor-options">
            {creditorOptions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>

          <SheetSection title="金额与还款">
            <SheetRow label="剩余欠款" htmlFor="liability-balance" error={errors.balance}>
              <div className="sheet-money">
                <input
                  id="liability-balance"
                  className="sheet-input sheet-input-num"
                  value={balance}
                  onChange={(event) => {
                    setBalance(event.target.value);
                    clearError('balance');
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                />
              <span className="sheet-affix">元</span>
                </div>
            </SheetRow>

            <SheetRow label="每月还款额" htmlFor="liability-monthly" error={errors.monthlyPayment}>
              <div className="sheet-money">
                <input
                  id="liability-monthly"
                  className="sheet-input sheet-input-num"
                  value={monthlyPayment}
                  onChange={(event) => {
                    setMonthlyPayment(event.target.value);
                    clearError('monthlyPayment');
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                />
              <span className="sheet-affix">元</span>
                </div>
            </SheetRow>

            <SheetRow label="每月还款日" htmlFor="liability-day" error={errors.dueDay}>
              <div className="sheet-money">
                <input
                  id="liability-day"
                  className="sheet-input sheet-input-num"
                  value={dueDay}
                  onChange={(event) => {
                    setDueDay(event.target.value);
                    clearError('dueDay');
                  }}
                  inputMode="numeric"
                  placeholder="1–31"
                  autoComplete="off"
                />
                <span className="sheet-affix">日</span>
              </div>
            </SheetRow>

            {showPlanOption ? (
              <label className="sheet-toggle-row">
                <span className="sheet-toggle-copy">
                  <span className="sheet-toggle-title">同时生成每月还款计划</span>
                  <small>会在「周期计划」里按还款日提前提醒，并关联到本负债</small>
                </span>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={createPlan}
                  onChange={(event) => setCreatePlan(event.target.checked)}
                />
                <span className="sheet-switch" aria-hidden="true" />
              </label>
            ) : null}
          </SheetSection>

          <SheetSection title="其他">
            <SheetRow label="备注" htmlFor="liability-note">
              <input
                id="liability-note"
                className="sheet-input"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="选填"
                maxLength={80}
                autoComplete="off"
              />
            </SheetRow>
          </SheetSection>
        </div>
      </form>
    </Modal>
  );
}
