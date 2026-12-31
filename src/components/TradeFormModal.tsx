import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Asset, StockTrade, TradeSide } from '../types';
import { useApp } from '../context/AppContext';
import { isValidDateKey } from '../lib/date';
import { formatNumber } from '../lib/money';
import { calcTradeFee, hasNegativeHolding, roundShares, tradeAmount } from '../lib/stock';
import { Modal } from './Modal';
import { SheetRow, SheetSection } from './SheetForm';

interface FormErrors {
  date?: string;
  shares?: string;
  price?: string;
}

function parseDecimal(input: string): number | null {
  const cleaned = input.replace(/[,，\s]/g, '');
  if (!cleaned) return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return value;
}

export function TradeFormModal({
  asset,
  trade,
  onClose,
}: {
  asset: Asset;
  trade?: StockTrade;
  onClose: () => void;
}) {
  const { today, saveTrade } = useApp();
  const isEdit = Boolean(trade);
  const formId = useId();

  const [side, setSide] = useState<TradeSide>(trade?.side ?? 'buy');
  const [date, setDate] = useState(trade?.date ?? today);
  const [shares, setShares] = useState(trade ? String(trade.shares) : '');
  const [price, setPrice] = useState(trade ? String(trade.price) : '');
  const [note, setNote] = useState(trade?.note ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

  const parsedShares = parseDecimal(shares);
  const parsedPrice = parseDecimal(price);
  const roundedPrice =
    parsedPrice !== null ? Math.round(parsedPrice * 10000) / 10000 : null;
  const amountPreview =
    parsedShares !== null && parsedPrice !== null
      ? tradeAmount({ shares: parsedShares, price: parsedPrice })
      : 0;
  const feePreview =
    parsedShares !== null && parsedPrice !== null
      ? calcTradeFee({ shares: parsedShares, price: parsedPrice }, asset.feeRate)
      : 0;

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
    if (!isValidDateKey(date)) nextErrors.date = '请选择正确的交易日期';
    if (parsedShares === null || parsedShares <= 0) {
      nextErrors.shares = '请输入大于 0 的股数';
    }
    if (parsedPrice === null || parsedPrice <= 0) {
      nextErrors.price = '请输入大于 0 的成交价';
    }
    if (
      Object.keys(nextErrors).length === 0 &&
      parsedShares !== null &&
      parsedPrice !== null
    ) {
      const candidate: StockTrade = {
        id: trade?.id ?? '__new__',
        side,
        date,
        shares: roundShares(parsedShares),
        price: roundedPrice ?? parsedPrice,
        note: note.trim(),
        createdAt: trade?.createdAt ?? '',
      };
      const nextTrades = isEdit
        ? (asset.trades ?? []).map((item) => (item.id === trade?.id ? candidate : item))
        : [...(asset.trades ?? []), candidate];
      if (hasNegativeHolding(nextTrades)) {
        nextErrors.shares = '按日期累计后出现卖出超过持仓，请检查股数';
      }
    }
    setErrors(nextErrors);
    if (
      Object.keys(nextErrors).length > 0 ||
      parsedShares === null ||
      parsedPrice === null
    ) {
      return;
    }

    saveTrade(
      asset.id,
      {
        side,
        date,
        shares: roundShares(parsedShares),
        price: roundedPrice ?? parsedPrice,
        note: note.trim(),
      },
      trade?.id,
    );
    onClose();
  };

  return (
    <Modal
      variant="sheet"
      title={isEdit ? '编辑交易' : '添加交易'}
      formId={formId}
      submitLabel="保存"
      onClose={onClose}
    >
      <form id={formId} className="sheet-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body">
          <SheetSection title="交易信息">
            <SheetRow label="交易方向">
              <div className="sheet-segment" role="group" aria-label="交易方向">
                {(['buy', 'sell'] as const).map((key) => {
                  const selected = side === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`sheet-segment-btn${selected ? ' active' : ''}`}
                      onClick={() => {
                        setSide(key);
                        clearError('shares');
                      }}
                      aria-pressed={selected}
                    >
                      {key === 'buy' ? '买入' : '卖出'}
                    </button>
                  );
                })}
              </div>
            </SheetRow>

            <SheetRow label="交易日期" htmlFor="trade-date" error={errors.date}>
              <input
                id="trade-date"
                type="date"
                className="sheet-input sheet-input-date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  clearError('date');
                  clearError('shares');
                }}
                autoComplete="off"
              />
            </SheetRow>

            <SheetRow label="股数" htmlFor="trade-shares" error={errors.shares}>
              <input
                id="trade-shares"
                className="sheet-input sheet-input-num"
                value={shares}
                onChange={(event) => {
                  setShares(event.target.value);
                  clearError('shares');
                }}
                inputMode="decimal"
                placeholder="0"
                autoComplete="off"
              />
            </SheetRow>

            <SheetRow label="成交价" htmlFor="trade-price" error={errors.price}>
              <div className="sheet-money">
                <input
                  id="trade-price"
                  className="sheet-input sheet-input-num"
                  value={price}
                  onChange={(event) => {
                    setPrice(event.target.value);
                    clearError('price');
                  }}
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                />
                <span className="sheet-affix">元</span>
              </div>
            </SheetRow>

            <SheetRow label="备注" htmlFor="trade-note">
              <input
                id="trade-note"
                className="sheet-input"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="选填"
                maxLength={60}
                autoComplete="off"
              />
            </SheetRow>
          </SheetSection>

          <SheetSection title="金额预估">
            <SheetRow label="成交金额" htmlFor="trade-amount">
              <div className="sheet-money">
                <input
                  id="trade-amount"
                  className="sheet-input sheet-input-num sheet-input-readonly"
                  value={formatNumber(amountPreview)}
                  readOnly
                  tabIndex={-1}
                  aria-readonly="true"
                />
                <span className="sheet-affix">元</span>
              </div>
            </SheetRow>
            <SheetRow
              label="手续费"
              htmlFor="trade-fee"
              hint={`按手续费率 ${asset.feeRate}% 计算（可在「编辑资产」中修改）`}
            >
              <div className="sheet-money">
                <input
                  id="trade-fee"
                  className="sheet-input sheet-input-num sheet-input-readonly"
                  value={formatNumber(feePreview)}
                  readOnly
                  tabIndex={-1}
                  aria-readonly="true"
                />
                <span className="sheet-affix">元</span>
              </div>
            </SheetRow>
          </SheetSection>
        </div>
      </form>
    </Modal>
  );
}
