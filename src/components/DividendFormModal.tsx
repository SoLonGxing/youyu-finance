import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Asset, StockDividend } from '../types';
import { useApp } from '../context/AppContext';
import { isValidDateKey } from '../lib/date';
import { parseAmount } from '../lib/money';
import { Modal } from './Modal';
import { SheetRow, SheetSection } from './SheetForm';

interface FormErrors {
  date?: string;
  amount?: string;
}

export function DividendFormModal({
  asset,
  dividend,
  onClose,
}: {
  asset: Asset;
  dividend?: StockDividend;
  onClose: () => void;
}) {
  const { today, saveDividend } = useApp();
  const isEdit = Boolean(dividend);
  const formId = useId();

  const [date, setDate] = useState(dividend?.date ?? today);
  const [amount, setAmount] = useState(dividend ? String(dividend.amount) : '');
  const [note, setNote] = useState(dividend?.note ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    const parsedAmount = parseAmount(amount);
    if (!isValidDateKey(date)) nextErrors.date = '请选择正确的分红日期';
    if (parsedAmount === null || parsedAmount <= 0) {
      nextErrors.amount = '请输入大于 0 的分红金额';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || parsedAmount === null) return;

    saveDividend(
      asset.id,
      {
        date,
        amount: parsedAmount,
        note: note.trim(),
      },
      dividend?.id,
    );
    onClose();
  };

  return (
    <Modal
      variant="sheet"
      title={isEdit ? '编辑分红' : '记录分红'}
      formId={formId}
      submitLabel="保存"
      onClose={onClose}
    >
      <form id={formId} className="sheet-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body">
          <SheetSection title="分红信息">
            <SheetRow label="到账日期" htmlFor="dividend-date" error={errors.date}>
              <input
                id="dividend-date"
                type="date"
                className="sheet-input sheet-input-date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  setErrors((prev) => ({ ...prev, date: undefined }));
                }}
                autoComplete="off"
              />
            </SheetRow>

            <SheetRow label="分红金额" htmlFor="dividend-amount" error={errors.amount}>
              <div className="sheet-money">
                <input
                  id="dividend-amount"
                  className="sheet-input sheet-input-num"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setErrors((prev) => ({ ...prev, amount: undefined }));
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                />
                <span className="sheet-affix">元</span>
              </div>
            </SheetRow>

            <SheetRow label="备注" htmlFor="dividend-note">
              <input
                id="dividend-note"
                className="sheet-input"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="如 2026 年中期分红"
                maxLength={60}
                autoComplete="off"
              />
            </SheetRow>
          </SheetSection>
        </div>
      </form>
    </Modal>
  );
}
