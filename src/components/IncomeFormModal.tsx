import { useState } from 'react';
import type { FormEvent } from 'react';
import { Banknote, Check } from 'lucide-react';
import type { FlowRecord } from '../types';
import { useApp } from '../context/AppContext';
import { INCOME_CATEGORIES } from '../data/categories';
import { isValidDateKey } from '../lib/date';
import { parseAmount } from '../lib/money';
import { Modal } from './Modal';

interface FormErrors {
  amount?: string;
  date?: string;
}

export function IncomeFormModal({
  record,
  onClose,
}: {
  record?: FlowRecord;
  onClose: () => void;
}) {
  const { today, saveIncome } = useApp();
  const isEdit = Boolean(record);

  const [amount, setAmount] = useState(record ? String(record.amount) : '');
  const [date, setDate] = useState(record?.date ?? today);
  const [category, setCategory] = useState(record?.category || '工资');
  const [note, setNote] = useState(record?.note ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const parsedAmount = parseAmount(amount);
    if (parsedAmount === null || parsedAmount <= 0) {
      nextErrors.amount = '请输入大于 0 的金额';
    }
    if (!isValidDateKey(date)) {
      nextErrors.date = '请选择正确的日期';
    } else if (date > today) {
      nextErrors.date = '收入日期不能晚于今天';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || parsedAmount === null) return;

    saveIncome(
      {
        amount: parsedAmount,
        date,
        category,
        note: note.trim(),
      },
      record?.id,
    );
    onClose();
  };

  return (
    <Modal
      title={isEdit ? '编辑收入记录' : '记一笔收入'}
      subtitle="记录实际到账的收入；固定收入可在周期计划里添加"
      icon={<Banknote size={20} />}
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="form-grid two">
            <div className="field">
              <label className="field-label" htmlFor="income-amount">
                收入金额
              </label>
              <div className="input-affix">
                <span>¥</span>
                <input
                  id="income-amount"
                  className={`input ${errors.amount ? 'has-error' : ''}`}
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoFocus
                  autoComplete="off"
                />
              </div>
              {errors.amount ? <p className="field-error">{errors.amount}</p> : null}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="income-date">
                到账日期
              </label>
              <input
                id="income-date"
                type="date"
                className={`input ${errors.date ? 'has-error' : ''}`}
                value={date}
                max={today}
                onChange={(event) => {
                  setDate(event.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                }}
              />
              {errors.date ? <p className="field-error">{errors.date}</p> : null}
            </div>
          </div>

          <div className="field">
            <span className="field-label">收入分类</span>
            <div className="chip-wrap">
              {INCOME_CATEGORIES.map((item) => {
                const selected = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    className={`chip ${selected ? 'active' : ''}`}
                    onClick={() => setCategory(item)}
                    aria-pressed={selected}
                  >
                    {selected ? <Check size={13} strokeWidth={2.6} /> : null}
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field field-last">
            <label className="field-label" htmlFor="income-note">
              备注
              <span className="field-optional">选填</span>
            </label>
            <input
              id="income-note"
              className="input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="例如：本月工资、基金现金分红"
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
            {isEdit ? '保存修改' : '记入收入'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
