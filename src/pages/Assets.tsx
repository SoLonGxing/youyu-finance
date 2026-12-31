import { useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import type { AssetCategory, AssetNature } from '../types';
import { useApp } from '../context/AppContext';
import {
  ASSET_CATEGORIES,
  ASSET_CATEGORY_ORDER,
  ASSET_NATURES,
  ASSET_NATURE_ORDER,
} from '../data/categories';
import { assetCategorySupports, assetFieldLabel } from '../data/assetFields';
import { formatSlashDate } from '../lib/date';
import { sumBy } from '../lib/money';
import { formatQuantity, summarizeStock } from '../lib/stock';
import { Amount, EmptyState } from '../components/ui';

/** 资产属性开关默认停在「非固定资产」 */
const DEFAULT_NATURE: AssetNature = 'nonfixed';

export function Assets() {
  const { data, openModal, openAsset } = useApp();
  const [categoryFilter, setCategoryFilter] = useState<AssetCategory | 'all'>('all');
  const [natureFilter, setNatureFilter] = useState<AssetNature>(DEFAULT_NATURE);
  const [institutionFilter, setInstitutionFilter] = useState<string>('all');

  const assets = data.assets;

  const institutionMap = new Map<string, number>();
  assets.forEach((asset) => {
    institutionMap.set(
      asset.institution,
      (institutionMap.get(asset.institution) ?? 0) + asset.balance,
    );
  });
  const institutions = Array.from(institutionMap.entries())
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'zh-CN'));

  const activeInstitution = institutions.some((item) => item.name === institutionFilter)
    ? institutionFilter
    : 'all';

  // 资产属性用开关切换（固定资产 / 非固定资产）；资产类别只列出当前属性下的种类
  const natureScopedAssets = assets.filter((asset) => asset.nature === natureFilter);
  const categoryCount = (category: AssetCategory) =>
    natureScopedAssets.filter((asset) => asset.category === category).length;

  const filteredAssets = assets
    .filter((asset) => asset.nature === natureFilter)
    .filter((asset) => categoryFilter === 'all' || asset.category === categoryFilter)
    .filter((asset) => activeInstitution === 'all' || asset.institution === activeInstitution)
    .slice()
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name, 'zh-CN'));

  const filteredTotal = sumBy(filteredAssets, (asset) => asset.balance);
  const hasFilter =
    natureFilter !== DEFAULT_NATURE || categoryFilter !== 'all' || activeInstitution !== 'all';
  const visibleCategories = ASSET_CATEGORY_ORDER.filter(
    (key) => categoryCount(key) > 0 || categoryFilter === key,
  );
  /** 未选类别时下拉框显示占位文字「资金类别」，选项列表里用「全部」表示不筛选 */
  const CATEGORY_PLACEHOLDER = '资金类别';
  const categoryLabel =
    categoryFilter === 'all' ? CATEGORY_PLACEHOLDER : ASSET_CATEGORIES[categoryFilter].label;

  // 切换资产属性开关时，类别回到「全部」，避免保留另一层里不存在的类别
  const handleNatureFilter = (next: AssetNature) => {
    setNatureFilter(next);
    setCategoryFilter('all');
  };

  const resetFilters = () => {
    setNatureFilter(DEFAULT_NATURE);
    setCategoryFilter('all');
    setInstitutionFilter('all');
  };

  return (
    <div className="page-stack">
      {assets.length === 0 ? (
        <div className="card empty-card">
          <EmptyState
            icon={Wallet}
            title="还没有资产记录"
            description="从银行卡、支付宝或投资账户开始，记下每一笔资产并标注所属机构和资产属性，之后就能按类别、属性和机构筛选。"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openModal({ type: 'asset' })}
              >
                <Plus size={16} />
                添加第一笔资产
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="filters-panel">
            <div className="filter-row-main">
              <div className="filter-field filter-field-nature">
                <span className="filter-label">资产属性</span>
                <div className="nature-switch" role="group" aria-label="资产属性">
                  {ASSET_NATURE_ORDER.map((key) => {
                    const active = natureFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-nature={key}
                        className={`nature-switch-option ${active ? 'active' : ''}`}
                        aria-pressed={active}
                        onClick={() => handleNatureFilter(key)}
                      >
                        {ASSET_NATURES[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="filter-field filter-field-category">
                <span className="filter-label">资产类别</span>
                <div className="select-wrap select-wrap-fit select-wrap-wide">
                  <span className="select-sizer" aria-hidden="true">
                    {categoryLabel}
                  </span>
                  <select
                    className="select select-plain"
                    value={categoryFilter === 'all' ? '' : categoryFilter}
                    onChange={(event) => {
                      const value = event.target.value;
                      setCategoryFilter(value === 'all' ? 'all' : (value as AssetCategory));
                    }}
                    aria-label="按资产类别筛选"
                  >
                    <option value="" disabled hidden>
                      {CATEGORY_PLACEHOLDER}
                    </option>
                    <option value="all">全部</option>
                    {visibleCategories.map((key) => (
                      <option key={key} value={key}>
                        {ASSET_CATEGORIES[key].label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} className="select-chevron" />
                </div>
              </div>
            </div>

            <div className="filter-line">
              <span className="filter-label">所属机构</span>
              <div className="filter-controls">
                <div className="select-wrap">
                  <Building2 size={15} />
                  <select
                    className="select"
                    value={activeInstitution}
                    onChange={(event) => setInstitutionFilter(event.target.value)}
                    aria-label="按所属机构筛选"
                  >
                    <option value="all">全部机构</option>
                    {institutions.map((item) => (
                      <option key={item.name} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} className="select-chevron" />
                </div>
                {hasFilter ? (
                  <button type="button" className="link-btn reset-btn" onClick={resetFilters}>
                    <X size={14} />
                    重置筛选
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="section-bar">
            <div>
              <h2 className="section-title">资产明细</h2>
              <p className="section-sub">
                共 {filteredAssets.length} 项{hasFilter ? '（已筛选）' : ''} · 合计{' '}
                <Amount value={filteredTotal} />
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => openModal({ type: 'asset' })}
            >
              <Plus size={15} />
              添加资产
            </button>
          </div>

          {filteredAssets.length === 0 ? (
            <div className="card empty-card">
              <EmptyState
                compact
                icon={SlidersHorizontal}
                title="没有符合筛选条件的资产"
                description="换一个类别、属性或机构看看，或者重置筛选条件。"
                action={
                  <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                    重置筛选
                  </button>
                }
              />
            </div>
          ) : (
            <div className="entity-grid">
              {filteredAssets.map((asset) => {
                const meta = ASSET_CATEGORIES[asset.category];
                const stockSummary =
                  asset.category === 'investment'
                    ? summarizeStock(
                        asset.trades ?? [],
                        asset.dividends ?? [],
                        asset.feeRate ?? 0,
                      )
                    : null;
                return (
                  <article
                    className="entity-card asset-card is-clickable"
                    key={asset.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`查看「${asset.name}」详情`}
                    onClick={() => openAsset(asset.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openAsset(asset.id);
                      }
                    }}
                  >
                    <div className="asset-main-row">
                      <h3>{asset.name}</h3>
                      {asset.category === 'bank' ? null : (
                        <strong className="asset-amount">
                          <Amount value={asset.balance} />
                        </strong>
                      )}
                    </div>

                    <div className="asset-meta-row">
                      <span className="asset-cat">{meta.label}</span>
                      <span className="asset-inst" title={asset.institution}>
                        <Building2 size={12} />
                        {asset.institution}
                      </span>
                      <ChevronRight size={16} className="asset-go" aria-hidden="true" />
                    </div>

                    {asset.category === 'insurance' ? (
                      asset.coverageAmount > 0 || asset.annualPremium > 0 ? (
                        <div className="asset-sub-row">
                          {asset.coverageAmount > 0 ? (
                            <span className="asset-sub-item">
                              {assetFieldLabel(asset.category, 'coverageAmount', '保额')}{' '}
                              <strong>
                                <Amount value={asset.coverageAmount} />
                              </strong>
                            </span>
                          ) : null}
                          {asset.annualPremium > 0 ? (
                            <span className="asset-sub-item">
                              {assetFieldLabel(asset.category, 'annualPremium', '年缴保费')}{' '}
                              <strong>
                                <Amount value={asset.annualPremium} />
                              </strong>
                            </span>
                          ) : null}
                        </div>
                      ) : null
                    ) : stockSummary && stockSummary.hasTrades ? (
                      <div className="asset-sub-row">
                        {stockSummary.cleared ? (
                          <span className="asset-sub-item">
                            <strong>已清仓</strong>
                          </span>
                        ) : (
                          <span className="asset-sub-item">
                            持仓{' '}
                            <strong>{formatQuantity(stockSummary.shares)} 股</strong>
                          </span>
                        )}
                        <span className="asset-sub-item">
                          手续费合计{' '}
                          <strong>
                            <Amount value={stockSummary.totalFee} />
                          </strong>
                        </span>
                      </div>
                    ) : assetCategorySupports(asset.category, 'maturityDate') ||
                    assetCategorySupports(asset.category, 'maturityInterest') ? (
                      <div className="asset-sub-row">
                        {assetCategorySupports(asset.category, 'maturityDate') ? (
                          <span className="asset-sub-item">
                            {assetFieldLabel(asset.category, 'maturityDate', '到期日')}{' '}
                            <strong>{formatSlashDate(asset.maturityDate)}</strong>
                          </span>
                        ) : null}
                        {assetCategorySupports(asset.category, 'maturityInterest') ? (
                          <span className="asset-sub-item">
                            {assetFieldLabel(asset.category, 'maturityInterest', '到期利息')}{' '}
                            <strong>
                              <Amount value={asset.maturityInterest} />
                            </strong>
                          </span>
                        ) : null}
                      </div>
                    ) : asset.category === 'property' && (asset.costBasis > 0 || asset.purchaseDate) ? (
                      <div className="asset-sub-row">
                        {asset.costBasis > 0 ? (
                          <span className="asset-sub-item">
                            购入价格{' '}
                            <strong>
                              <Amount value={asset.costBasis} />
                            </strong>
                          </span>
                        ) : null}
                        {asset.purchaseDate ? (
                          <span className="asset-sub-item">
                            购入日期 <strong>{formatSlashDate(asset.purchaseDate)}</strong>
                          </span>
                        ) : null}
                      </div>
                    ) : asset.category === 'bank' && asset.cardLast4 ? (
                      <div className="asset-sub-row">
                        <span className="asset-sub-item">
                          卡号尾号 <strong>{asset.cardLast4}</strong>
                        </span>
                      </div>
                    ) : asset.category === 'demandDeposit' && asset.annualRate > 0 ? (
                      <div className="asset-sub-row">
                        <span className="asset-sub-item">
                          {assetFieldLabel(asset.category, 'annualRate', '年利率')}{' '}
                          <strong>{asset.annualRate}%</strong>
                        </span>
                      </div>
                    ) : null}
                  </article>
                );
              })}

              <button
                type="button"
                className="add-tile"
                onClick={() => openModal({ type: 'asset' })}
              >
                <span className="add-tile-icon">
                  <Plus size={22} />
                </span>
                <strong>添加资产</strong>
                <span>银行卡、理财、房产…</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
