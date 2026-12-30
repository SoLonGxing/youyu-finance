import { useState } from 'react';
import type { FormEvent } from 'react';
import { Check, CreditCard } from 'lucide-react';
import type { Liability, LiabilityCategory } from '../types';
import { useApp } from '../context/AppContext';
import {
  CREDITOR_SUGGESTIONS,
  LIABILITY_CATEGORIES,
  LIABILITY_CATEGORY_ORDER,
} from '../data/categories';
import { parseAmount, roundMoney } from '../lib/money';
import { Modal } from './Modal';
import type { ToneStyle } from './ui';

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
  const { saveLiability } = useApp();
  const isEdit = Boolean(liability);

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

  const parsedMonthlyForCheckbox = parseAmount(monthlyPayment);
  const showPlanOption = !isEdit && parsedMonthlyForCheckbox !== null && parsedMonthlyForCheckbox > 0;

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

    saveLiability(
      {
        name: trimmedName,
        category,
        creditor: trimmedCreditor,
        balance: parsedBalance,
        monthlyPayment: roundMoney(parsedMonthly),
        dueDay: dayNumber,
        note: note.trim(),
        createPlan,
      },
      liability?.id,
    );
    onClose();
  };

  return (
    <Modal
      title={isEdit ? '编辑负债' : '添加负债'}
      subtitle="记录当前欠款与每月还款安排"
      icon={<CreditCard size={20} />}
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="field">
            <label className="field-label" htmlFor="liability-name">
              负债名称
            </label>
            <input
              id="liability-name"
              className={`input ${errors.name ? 'has-error' : ''}`}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="例如：住房贷款、信用卡账单"
              maxLength={30}
              autoFocus
              autoComplete="off"
            />
            {errors.name ? <p className="field-error">{errors.name}</p> : null}
          </div>

          <div className="field">
            <span className="field-label">负债类别</span>
            <div className="choice-grid cols-4">
              {LIABILITY_CATEGORY_ORDER.map((key) => {
                const meta = LIABILITY_CATEGORIES[key];
                const Icon = meta.icon;
                const selected = category === key;
                const style: ToneStyle = { '--tone': meta.color, '--tone-soft': meta.soft };
                return (
                  <button
                    key={key}
                    type="button"
                    className={`choice ${selected ? 'selected' : ''}`}
                    style={style}
                    onClick={() => setCategory(key)}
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
            <label className="field-label" htmlFor="liability-creditor">
              债权方 / 机构
              <span className="field-required">必填</span>
            </label>
            <input
              id="liability-creditor"
              className={`input ${errors.creditor ? 'has-error' : ''}`}
              value={creditor}
              onChange={(event) => {
                setCreditor(event.target.value);
                if (errors.creditor) setErrors((prev) => ({ ...prev, creditor: undefined }));
              }}
              placeholder="例如：招商银行、亲友"
              maxLength={30}
              autoComplete="off"
            />
            <div className="suggest-chips">
              {CREDITOR_SUGGESTIONS.map((item) => {
                const selected = creditor.trim() === item;
                return (
                  <button
                    key={item}
                    type="button"
                    className={`chip chip-sm ${selected ? 'active' : ''}`}
                    onClick={() => {
                      setCreditor(item);
                      if (errors.creditor) setErrors((prev) => ({ ...prev, creditor: undefined }));
                    }}
                  >
                    {selected ? <Check size={12} strokeWidth={2.6} /> : null}
                    {item}
                  </button>
                );
              })}
            </div>
            {errors.creditor ? <p className="field-error">{errors.creditor}</p> : null}
          </div>

          <div className="form-grid three">
            <div className="field">
              <label className="field-label" htmlFor="liability-balance">
                剩余欠款
              </label>
              <div className="input-affix">
                <span>¥</span>
                <input
                  id="liability-balance"
                  className={`input ${errors.balance ? 'has-error' : ''}`}
                  value={balance}
                  onChange={(event) => {
                    setBalance(event.target.value);
                    if (errors.balance) setErrors((prev) => ({ ...prev, balance: undefined }));
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                />
              </div>
              {errors.balance ? <p className="field-error">{errors.balance}</p> : null}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="liability-monthly">
                每月还款额
                <span className="field-optional">可留空</span>
              </label>
              <div className="input-affix">
                <span>¥</span>
                <input
                  id="liability-monthly"
                  className={`input ${errors.monthlyPayment ? 'has-error' : ''}`}
                  value={monthlyPayment}
                  onChange={(event) => {
                    setMonthlyPayment(event.target.value);
                    if (errors.monthlyPayment) {
                      setErrors((prev) => ({ ...prev, monthlyPayment: undefined }));
                    }
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                />
              </div>
              {errors.monthlyPayment ? (
                <p className="field-error">{errors.monthlyPayment}</p>
              ) : null}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="liability-day">
                每月还款日
              </label>
              <div className="input-affix input-suffix">
                <input
                  id="liability-day"
                  className={`input ${errors.dueDay ? 'has-error' : ''}`}
                  value={dueDay}
                  onChange={(event) => {
                    setDueDay(event.target.value);
                    if (errors.dueDay) setErrors((prev) => ({ ...prev, dueDay: undefined }));
                  }}
                  inputMode="numeric"
                  placeholder="1–31"
                  autoComplete="off"
                />
                <span className="affix-suffix">日</span>
              </div>
              {errors.dueDay ? <p className="field-error">{errors.dueDay}</p> : null}
            </div>
          </div>

          {showPlanOption ? (
            <label className="check-card">
              <input
                type="checkbox"
                className="sr-only"
                checked={createPlan}
                onChange={(event) => setCreatePlan(event.target.checked)}
              />
              <span className="check-card-box" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
              <span className="check-card-text">
                <strong>同时生成每月还款计划</strong>
                <small>
                  会在「周期计划」里创建一条每月还款事项，按还款日提前提醒你，并关联到本负债。
                </small>
              </span>
            </label>
          ) : null}

          <div className="field field-last">
            <label className="field-label" htmlFor="liability-note">
              备注
              <span className="field-optional">选填</span>
            </label>
            <input
              id="liability-note"
              className="input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="例如：剩余本金、利率或还款方式"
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
            {isEdit ? '保存修改' : '添加负债'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
