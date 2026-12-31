import { useState } from 'react';
import { ArrowLeft, Building2, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import type { StockDividend, StockTrade } from '../types';
import { useApp } from '../context/AppContext';
import { ASSET_CATEGORIES, ASSET_NATURES } from '../data/categories';
import { ASSET_CATEGORY_FORM_CONFIG, assetCategorySupports, assetFieldLabel } from '../data/assetFields';
import { DEFAULT_MATURITY_DATE, formatMonthDayFromIso, formatSlashDate } from '../lib/date';
import { formatTermMonths } from '../lib/interest';
import {
  calcTradeFee,
  formatQuantity,
  sortTrades,
  summarizeStock,
  tradeAmount,
} from '../lib/stock';
import { Amount, EmptyState } from '../components/ui';
import { TradeFormModal } from '../components/TradeFormModal';
import { DividendFormModal } from '../components/DividendFormModal';

/**
 * 资产详情页（隐藏页面，不在侧边栏 / 底部导航中）：
 * 在资产列表点击任意资产卡片进入，查看完整信息并编辑 / 删除。
 */
export function AssetDetail({ assetId }: { assetId: string | null }) {
  const {
    data,
    navigate,
    openModal,
    requestConfirm,
    deleteAsset,
    deleteTrade,
    deleteDividend,
  } = useApp();
  const asset = assetId ? data.assets.find((item) => item.id === assetId) : undefined;
  const category = asset?.category ?? 'other';
  const categoryMeta = ASSET_CATEGORIES[category];
  const categoryConfig = ASSET_CATEGORY_FORM_CONFIG[category];
  const isInvestment = category === 'investment';
  const trades = asset?.trades ?? [];
  const dividends = asset?.dividends ?? [];
  const sortedTrades = sortTrades(trades);
  const sortedDividends = dividends
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));
  const stockTotals = summarizeStock(trades, dividends, asset?.feeRate ?? 0);
  const [tradeModal, setTradeModal] = useState<{ trade?: StockTrade } | null>(null);
  const [dividendModal, setDividendModal] = useState<{ dividend?: StockDividend } | null>(
    null,
  );

  const handleDeleteTrade = (trade: StockTrade) => {
    if (!asset) return;
    requestConfirm({
      title: '删除这笔交易？',
      description: `将删除 ${formatSlashDate(trade.date)}「${
        trade.side === 'buy' ? '买入' : '卖出'
      } ${formatQuantity(trade.shares)} 股」记录，持仓、手续费与收益统计会同步更新。`,
      confirmLabel: '删除交易',
      tone: 'danger',
      onConfirm: () => deleteTrade(asset.id, trade.id),
    });
  };

  const handleDeleteDividend = (dividend: StockDividend) => {
    if (!asset) return;
    requestConfirm({
      title: '删除这条分红记录？',
      description: `将删除 ${formatSlashDate(dividend.date)} 的分红记录，分红合计与收益统计会同步更新。`,
      confirmLabel: '删除分红',
      tone: 'danger',
      onConfirm: () => deleteDividend(asset.id, dividend.id),
    });
  };

  const handleDelete = () => {
    if (!asset) return;
    requestConfirm({
      title: '删除这笔资产？',
      description: `「${asset.name}」（${asset.institution}）将从资产列表中移除，总资产与净资产也会同步减少，删除后无法恢复。`,
      confirmLabel: '删除资产',
      tone: 'danger',
      onConfirm: () => {
        deleteAsset(asset.id);
        navigate('assets');
      },
    });
  };

  return (
    <div className="page-stack asset-detail">
      <div className="detail-top">
        <button type="button" className="link-btn detail-back" onClick={() => navigate('assets')}>
          <ArrowLeft size={16} />
          返回资产列表
        </button>
      </div>

      {asset ? (
        <>
          <section className="card asset-hero-card" aria-label="资产概览">
            <div className="asset-hero-badges">
              <span
                className="entity-badge"
                style={{
                  background: categoryMeta.soft,
                  color: categoryMeta.color,
                }}
              >
                {categoryMeta.label}
              </span>
              <span
                className="entity-badge"
                style={{
                  background: ASSET_NATURES[asset.nature].soft,
                  color: ASSET_NATURES[asset.nature].color,
                }}
              >
                {ASSET_NATURES[asset.nature].label}
              </span>
            </div>

            <h2 className="asset-hero-name">{asset.name}</h2>
            <p className="asset-hero-inst">
              <Building2 size={14} />
              {asset.institution}
            </p>

            {asset.category === 'bank' ? null : (
              <>
                <p className="asset-hero-label">{categoryConfig.balanceLabel}</p>
                <div className="asset-hero-amount">
                  <Amount value={asset.balance} />
                </div>
              </>
            )}

            <div className="asset-hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openModal({ type: 'asset', asset })}
              >
                <Pencil size={15} />
                编辑资产
              </button>
              <button type="button" className="btn btn-secondary asset-delete-btn" onClick={handleDelete}>
                <Trash2 size={15} />
                删除资产
              </button>
            </div>
          </section>

          <section className="card detail-card" aria-label="资产信息">
            <h3 className="detail-card-title">资产信息</h3>
            <dl className="detail-list">
              <div className="detail-row">
                <dt>资产类别</dt>
                <dd>{categoryMeta.label}</dd>
              </div>
              <div className="detail-row">
                <dt>资产属性</dt>
                <dd>{ASSET_NATURES[asset.nature].label}</dd>
              </div>
              <div className="detail-row">
                <dt>{categoryConfig.institutionLabel}</dt>
                <dd>{asset.institution}</dd>
              </div>
              {assetCategorySupports(category, 'insuranceType') && asset.insuranceType ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'insuranceType', '险种类型')}</dt>
                  <dd>{asset.insuranceType}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'policyNumber') && asset.policyNumber ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'policyNumber', '保单号')}</dt>
                  <dd>{asset.policyNumber}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'coverageAmount') && asset.coverageAmount > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'coverageAmount', '保额')}</dt>
                  <dd>
                    <Amount value={asset.coverageAmount} />
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'annualPremium') && asset.annualPremium > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'annualPremium', '年缴保费')}</dt>
                  <dd>
                    <Amount value={asset.annualPremium} />
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'premiumPeriod') && asset.premiumPeriod ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'premiumPeriod', '缴费期间')}</dt>
                  <dd>{asset.premiumPeriod}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'cardLast4') && asset.cardLast4 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'cardLast4', '卡号尾号')}</dt>
                  <dd>{asset.cardLast4}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'annualRate') && asset.annualRate > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'annualRate', '年利率')}</dt>
                  <dd>{asset.annualRate}%</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'termMonths') && asset.termMonths > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'termMonths', '存期')}</dt>
                  <dd>{formatTermMonths(asset.termMonths)}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'startDate') && asset.startDate ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'startDate', '起息日')}</dt>
                  <dd>{formatSlashDate(asset.startDate)}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'costBasis') && asset.costBasis > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'costBasis', '投入本金')}</dt>
                  <dd>
                    <Amount value={asset.costBasis} />
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'purchaseDate') && asset.purchaseDate ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'purchaseDate', '购入日期')}</dt>
                  <dd>{formatSlashDate(asset.purchaseDate)}</dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'maturityDate') ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'maturityDate', '到期日')}</dt>
                  <dd>
                    {formatSlashDate(asset.maturityDate)}
                    {asset.maturityDate === DEFAULT_MATURITY_DATE ? (
                      <span className="detail-tag">无到期日</span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'maturityInterest') ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'maturityInterest', '到期利息')}</dt>
                  <dd>
                    <Amount value={asset.maturityInterest} />
                  </dd>
                </div>
              ) : null}
              {assetCategorySupports(category, 'feeRate') && asset.feeRate > 0 ? (
                <div className="detail-row">
                  <dt>{assetFieldLabel(category, 'feeRate', '手续费率')}</dt>
                  <dd>{asset.feeRate}%</dd>
                </div>
              ) : null}
              {asset.note ? (
                <div className="detail-row">
                  <dt>备注</dt>
                  <dd>{asset.note}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          {isInvestment ? (
            <>
              <section className="card detail-card stock-card" aria-label="股票交易">
                <div className="detail-card-head">
                  <h3 className="detail-card-title">股票交易</h3>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setTradeModal({})}
                  >
                    <Plus size={14} />
                    添加交易
                  </button>
                </div>

                {trades.length === 0 ? (
                  <p className="stock-empty">
                    记录每次买入 / 卖出，自动按手续费率计算每笔手续费；持仓归零时汇总清仓手续费与收益。
                  </p>
                ) : (
                  <>
                    {stockTotals.cleared ? (
                      <div className="stock-cleared" role="status">
                        <span className="stock-cleared-badge">已清仓</span>
                        <div className="stock-cleared-main">
                          <span>清仓净收益（已扣手续费、含分红）</span>
                          <strong>
                            <Amount value={stockTotals.netProfit} sign />
                          </strong>
                        </div>
                      </div>
                    ) : null}

                    <div className="stock-stats">
                      <div className="stock-stat">
                        <span>当前持仓</span>
                        <strong>{formatQuantity(stockTotals.shares)} 股</strong>
                      </div>
                      <div className="stock-stat">
                        <span>手续费合计（{asset.feeRate}%）</span>
                        <strong>
                          <Amount value={stockTotals.totalFee} />
                        </strong>
                      </div>
                      <div className="stock-stat">
                        <span>累计买入</span>
                        <strong>
                          <Amount value={stockTotals.buyAmount} />
                        </strong>
                      </div>
                      <div className="stock-stat">
                        <span>累计卖出</span>
                        <strong>
                          <Amount value={stockTotals.sellAmount} />
                        </strong>
                      </div>
                      <div className="stock-stat">
                        <span>分红合计</span>
                        <strong>
                          <Amount value={stockTotals.dividendTotal} />
                        </strong>
                      </div>
                      <div className="stock-stat">
                        <span>{stockTotals.cleared ? '清仓净收益' : '净现金流'}</span>
                        <strong>
                          <Amount value={stockTotals.netProfit} sign />
                        </strong>
                      </div>
                    </div>

                    <ul className="stock-list">
                      {sortedTrades.map((trade) => (
                        <li key={trade.id} className="stock-item">
                          <div className="stock-item-head">
                            <span
                              className={`stock-side ${
                                trade.side === 'buy' ? 'is-buy' : 'is-sell'
                              }`}
                            >
                              {trade.side === 'buy' ? '买入' : '卖出'}
                            </span>
                            <span className="stock-item-date">
                              {formatSlashDate(trade.date)}
                            </span>
                            <strong className="stock-item-amount">
                              <Amount value={tradeAmount(trade)} />
                            </strong>
                            <span className="stock-item-actions">
                              <button
                                type="button"
                                className="icon-btn icon-btn-sm"
                                aria-label={`编辑 ${formatSlashDate(trade.date)} 的交易`}
                                onClick={() => setTradeModal({ trade })}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn icon-btn-sm danger"
                                aria-label={`删除 ${formatSlashDate(trade.date)} 的交易`}
                                onClick={() => handleDeleteTrade(trade)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </span>
                          </div>
                          <div className="stock-item-sub">
                            <span>
                              {formatQuantity(trade.shares)} 股 ×{' '}
                              {formatQuantity(trade.price)}
                            </span>
                            <span>
                              手续费 <Amount value={calcTradeFee(trade, asset.feeRate)} />
                            </span>
                            {trade.note ? (
                              <span className="stock-item-note">{trade.note}</span>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>

                    {asset.feeRate <= 0 ? (
                      <p className="stock-fee-note">
                        尚未设置手续费率，可在「编辑资产」中填写后自动计算每笔手续费。
                      </p>
                    ) : null}
                  </>
                )}
              </section>

              <section className="card detail-card stock-card" aria-label="分红记录">
                <div className="detail-card-head">
                  <h3 className="detail-card-title">分红记录</h3>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setDividendModal({})}
                  >
                    <Plus size={14} />
                    记录分红
                  </button>
                </div>

                {sortedDividends.length === 0 ? (
                  <p className="stock-empty">
                    还没有分红记录，现金分红会累计到上面的收益统计中。
                  </p>
                ) : (
                  <ul className="stock-list">
                    {sortedDividends.map((dividend) => (
                      <li key={dividend.id} className="stock-item">
                        <div className="stock-item-head">
                          <span className="stock-side is-dividend">分红</span>
                          <span className="stock-item-date">
                            {formatSlashDate(dividend.date)}
                          </span>
                          <strong className="stock-item-amount">
                            <Amount value={dividend.amount} />
                          </strong>
                          <span className="stock-item-actions">
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm"
                              aria-label={`编辑 ${formatSlashDate(dividend.date)} 的分红`}
                              onClick={() => setDividendModal({ dividend })}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm danger"
                              aria-label={`删除 ${formatSlashDate(dividend.date)} 的分红`}
                              onClick={() => handleDeleteDividend(dividend)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </span>
                        </div>
                        {dividend.note ? (
                          <div className="stock-item-sub">
                            <span className="stock-item-note">{dividend.note}</span>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}

          <p className="detail-foot">更新于 {formatMonthDayFromIso(asset.updatedAt)}</p>
        </>
      ) : (
        <div className="card empty-card">
          <EmptyState
            icon={Wallet}
            title="没有找到这笔资产"
            description="它可能已被删除，或者数据已恢复为其他备份。"
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('assets')}>
                返回资产列表
              </button>
            }
          />
        </div>
      )}

      {tradeModal && asset ? (
        <TradeFormModal
          key={`trade-${tradeModal.trade?.id ?? 'new'}`}
          asset={asset}
          trade={tradeModal.trade}
          onClose={() => setTradeModal(null)}
        />
      ) : null}
      {dividendModal && asset ? (
        <DividendFormModal
          key={`dividend-${dividendModal.dividend?.id ?? 'new'}`}
          asset={asset}
          dividend={dividendModal.dividend}
          onClose={() => setDividendModal(null)}
        />
      ) : null}
    </div>
  );
}
