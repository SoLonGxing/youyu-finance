import type { StockDividend, StockTrade } from '../types';
import { roundMoney } from './money';

const SHARE_EPSILON = 1e-6;

export function roundShares(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 10000) / 10000;
}

/** 成交金额 = 股数 × 成交价 */
export function tradeAmount(trade: Pick<StockTrade, 'shares' | 'price'>): number {
  return roundMoney(trade.shares * trade.price);
}

/** 单笔手续费 = 成交金额 × 手续费率(%) */
export function calcTradeFee(
  trade: Pick<StockTrade, 'shares' | 'price'>,
  feeRatePercent: number,
): number {
  if (!Number.isFinite(feeRatePercent) || feeRatePercent <= 0) return 0;
  return roundMoney(tradeAmount(trade) * (feeRatePercent / 100));
}

/** 按日期升序（同日保持原有顺序） */
export function sortTrades(trades: StockTrade[]): StockTrade[] {
  return trades
    .map((trade, index) => ({ trade, index }))
    .sort((a, b) => a.trade.date.localeCompare(b.trade.date) || a.index - b.index)
    .map((item) => item.trade);
}

/** 任意时点是否出现卖出超过持仓（按日期顺序累计计算） */
export function hasNegativeHolding(trades: StockTrade[]): boolean {
  let shares = 0;
  for (const trade of sortTrades(trades)) {
    shares += trade.side === 'buy' ? trade.shares : -trade.shares;
    if (shares < -SHARE_EPSILON) return true;
  }
  return false;
}

export interface StockTotals {
  hasTrades: boolean;
  shares: number;
  buyAmount: number;
  sellAmount: number;
  buyFee: number;
  sellFee: number;
  totalFee: number;
  dividendTotal: number;
  /** 净现金流 / 清仓净收益 = 卖出 − 买入 − 手续费 + 分红 */
  netProfit: number;
  /** 有交易且当前持仓为 0 */
  cleared: boolean;
}

export function summarizeStock(
  trades: StockTrade[],
  dividends: StockDividend[],
  feeRatePercent: number,
): StockTotals {
  let shares = 0;
  let buyAmount = 0;
  let sellAmount = 0;
  let buyFee = 0;
  let sellFee = 0;
  for (const trade of trades) {
    const amount = tradeAmount(trade);
    const fee = calcTradeFee(trade, feeRatePercent);
    if (trade.side === 'buy') {
      shares += trade.shares;
      buyAmount += amount;
      buyFee += fee;
    } else {
      shares -= trade.shares;
      sellAmount += amount;
      sellFee += fee;
    }
  }
  const dividendTotal = dividends.reduce((sum, item) => sum + item.amount, 0);
  const roundedShares = roundShares(shares);
  const totalFee = roundMoney(buyFee + sellFee);
  const totalBuy = roundMoney(buyAmount);
  const totalSell = roundMoney(sellAmount);
  const netProfit = roundMoney(
    totalSell - totalBuy - totalFee + roundMoney(dividendTotal),
  );
  return {
    hasTrades: trades.length > 0,
    shares: Math.max(0, roundedShares),
    buyAmount: totalBuy,
    sellAmount: totalSell,
    buyFee: roundMoney(buyFee),
    sellFee: roundMoney(sellFee),
    totalFee,
    dividendTotal: roundMoney(dividendTotal),
    netProfit,
    cleared: trades.length > 0 && roundedShares <= SHARE_EPSILON,
  };
}

const quantityFormatter = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 4,
});

export function formatQuantity(value: number): string {
  return quantityFormatter.format(Number.isFinite(value) ? value : 0);
}
