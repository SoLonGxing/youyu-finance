import { useState } from 'react';
import { ChevronDown, ChevronRight, CreditCard, Landmark, Plus, SlidersHorizontal, X } from 'lucide-react';
import type { LiabilityCategory } from '../types';
import { useApp } from '../context/AppContext';
import { LIABILITY_CATEGORIES, LIABILITY_CATEGORY_ORDER } from '../data/categories';
import { sumBy } from '../lib/money';
import { Amount, EmptyState } from '../components/ui';

export function Liabilities() {
  const { data, openModal, openLiability } = useApp();
  const [categoryFilter, setCategoryFilter] = useState<LiabilityCategory | 'all'>('all');

  const liabilities = data.liabilities;

  const categoryCount = (category: LiabilityCategory) =>
    liabilities.filter((item) => item.category === category).length;

  const visibleCategories = LIABILITY_CATEGORY_ORDER.filter(
    (key) => categoryCount(key) > 0 || categoryFilter === key,
  );
  const filteredLiabilities = liabilities
    .filter((item) => categoryFilter === 'all' || item.category === categoryFilter)
    .slice()
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name, 'zh-CN'));
  const filteredTotal = sumBy(filteredLiabilities, (item) => item.balance);
  const hasFilter = categoryFilter !== 'all';

  const resetFilters = () => setCategoryFilter('all');

  return (
    <div className="page-stack">
      {liabilities.length === 0 ? (
        <div className="card empty-card">
          <EmptyState
            icon={CreditCard}
            title="还没有负债记录"
            description="房贷、车贷、信用卡或亲友借款，都可以如实记在这里。把负债算进去，净资产才是真实的。"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openModal({ type: 'liability' })}
              >
                <Plus size={16} />
                添加第一笔负债
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="filters-panel">
            <div className="filter-line">
              <span className="filter-label">负债类别</span>
              <div className="filter-controls">
                <div className="select-wrap">
                  <CreditCard size={15} />
                  <select
                    className="select"
                    value={categoryFilter}
                    onChange={(event) =>
                      setCategoryFilter(event.target.value as LiabilityCategory | 'all')
                    }
                    aria-label="按负债类别筛选"
                  >
                    <option value="all">全部类别</option>
                    {visibleCategories.map((key) => (
                      <option key={key} value={key}>
                        {LIABILITY_CATEGORIES[key].label}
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
              <h2 className="section-title">负债明细</h2>
              <p className="section-sub">
                共 {filteredLiabilities.length} 笔{hasFilter ? '（已筛选）' : ''} · 合计{' '}
                <Amount value={filteredTotal} />
              </p>
            </div>
            <div className="section-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openModal({ type: 'liability' })}
              >
                <Plus size={15} />
                添加负债
              </button>
            </div>
          </div>

          {filteredLiabilities.length === 0 ? (
            <div className="card empty-card">
              <EmptyState
                compact
                icon={SlidersHorizontal}
                title="没有符合筛选条件的负债"
                description="换一个类别看看，或者重置筛选条件。"
                action={
                  <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                    重置筛选
                  </button>
                }
              />
            </div>
          ) : (
            <div className="entity-grid">
              {filteredLiabilities.map((liability) => {
                const meta = LIABILITY_CATEGORIES[liability.category];
                return (
                  <article
                    className="entity-card asset-card is-clickable"
                    key={liability.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`查看「${liability.name}」详情`}
                    onClick={() => openLiability(liability.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openLiability(liability.id);
                      }
                    }}
                  >
                    <div className="asset-main-row">
                      <h3>{liability.name}</h3>
                      <strong className="asset-amount">
                        <Amount value={liability.balance} />
                      </strong>
                    </div>

                    <div className="asset-meta-row">
                      <span className="asset-cat">{meta.label}</span>
                      <span className="asset-inst" title={liability.creditor}>
                        <Landmark size={12} />
                        {liability.creditor}
                      </span>
                      <ChevronRight size={16} className="asset-go" aria-hidden="true" />
                    </div>

                    {liability.monthlyPayment > 0 ? (
                      <div className="asset-sub-row">
                        <span className="asset-sub-item">
                          每月还款{' '}
                          <strong>
                            <Amount value={liability.monthlyPayment} />
                          </strong>
                        </span>
                        <span className="asset-sub-item">
                          还款日 <strong>每月 {liability.dueDay} 日</strong>
                        </span>
                      </div>
                    ) : null}
                  </article>
                );
              })}

              <button
                type="button"
                className="add-tile"
                onClick={() => openModal({ type: 'liability' })}
              >
                <span className="add-tile-icon">
                  <Plus size={22} />
                </span>
                <strong>添加负债</strong>
                <span>房贷、信用卡、借款…</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
