import { useState } from 'react';
import {
  CalendarClock,
  CalendarDays,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  ReceiptText,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { LiabilityCategory } from '../types';
import { useApp } from '../context/AppContext';
import { LIABILITY_CATEGORIES, LIABILITY_CATEGORY_ORDER } from '../data/categories';
import { formatMonthDay } from '../lib/date';
import { formatPercent, sumBy } from '../lib/money';
import { Amount, EmptyState, IconTile } from '../components/ui';

export function Liabilities() {
  const {
    data,
    openModal,
    requestConfirm,
    deleteLiability,
    navigate,
  } = useApp();
  const [categoryFilter, setCategoryFilter] = useState<LiabilityCategory | 'all'>('all');

  const liabilities = data.liabilities;
  const totalLiabilities = sumBy(liabilities, (item) => item.balance);
  const totalAssets = sumBy(data.assets, (asset) => asset.balance);
  const monthlyTotal = sumBy(liabilities, (item) => item.monthlyPayment);
  const withMonthly = liabilities.filter((item) => item.monthlyPayment > 0).length;

  const plansByLiability = new Map<string, { id: string; name: string; nextDate: string }[]>();
  data.plans.forEach((plan) => {
    if (!plan.linkedLiabilityId) return;
    if (!data.liabilities.some((item) => item.id === plan.linkedLiabilityId)) return;
    const current = plansByLiability.get(plan.linkedLiabilityId) ?? [];
    current.push({ id: plan.id, name: plan.name, nextDate: plan.nextDate });
    plansByLiability.set(plan.linkedLiabilityId, current);
  });
  const linkedCount = liabilities.filter((item) => (plansByLiability.get(item.id) ?? []).length > 0).length;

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

  const handleDelete = (liabilityId: string) => {
    const target = liabilities.find((item) => item.id === liabilityId);
    if (!target) return;
    const linked = plansByLiability.get(target.id) ?? [];
    requestConfirm({
      title: '删除这笔负债？',
      description:
        linked.length > 0
          ? `「${target.name}」将从负债列表移除，总负债与净资产会同步更新。已关联的 ${linked.length} 项还款计划会继续保留，但不再关联本负债。`
          : `「${target.name}」将从负债列表移除，总负债与净资产会同步更新，删除后无法恢复。`,
      confirmLabel: '删除负债',
      tone: 'danger',
      onConfirm: () => deleteLiability(target.id),
    });
  };

  return (
    <div className="page-stack">
      <div className="summary-grid">
        <div className="stat-card accent">
          <div className="stat-head">
            <span className="stat-label">总负债</span>
            <span className="stat-icon" style={{ background: '#F8ECE6', color: '#B5684A' }}>
              <CreditCard size={17} />
            </span>
          </div>
          <div className="stat-value">
            <Amount value={totalLiabilities} />
          </div>
          <div className="stat-sub">
            {liabilities.length} 笔负债
            {totalAssets > 0 ? ` · 占总资产 ${formatPercent(totalLiabilities, totalAssets, 0)}` : ''}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">每月固定还款</span>
            <span className="stat-icon" style={{ background: '#EAF1F9', color: '#3F6FA8' }}>
              <Wallet size={17} />
            </span>
          </div>
          <div className="stat-value">
            <Amount value={monthlyTotal} />
          </div>
          <div className="stat-sub">来自 {withMonthly} 笔填写了月供的负债</div>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">关联还款计划</span>
            <span className="stat-icon" style={{ background: '#E6F0EB', color: '#1F6B54' }}>
              <CalendarClock size={17} />
            </span>
          </div>
          <div className="stat-value">
            {linkedCount}
            <span className="stat-unit"> / {liabilities.length} 笔</span>
          </div>
          <div className="stat-sub">已生成还款计划的负债数量</div>
        </div>
      </div>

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
              <div className="chip-row scroll-mobile">
                <button
                  type="button"
                  className={`chip ${categoryFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setCategoryFilter('all')}
                >
                  全部
                  <span className="chip-count">{liabilities.length}</span>
                </button>
                {visibleCategories.map((key) => {
                  const meta = LIABILITY_CATEGORIES[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`chip ${categoryFilter === key ? 'active' : ''}`}
                      onClick={() => setCategoryFilter(key)}
                    >
                      {meta.label}
                      <span className="chip-count">{categoryCount(key)}</span>
                    </button>
                  );
                })}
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
              {hasFilter ? (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setCategoryFilter('all')}
                >
                  重置筛选
                </button>
              ) : null}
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
                title="这个类别下还没有负债"
                description="换一个类别看看，或者重置筛选条件。"
                action={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setCategoryFilter('all')}
                  >
                    重置筛选
                  </button>
                }
              />
            </div>
          ) : (
            <div className="entity-grid">
              {filteredLiabilities.map((liability) => {
                const meta = LIABILITY_CATEGORIES[liability.category];
                const linkedPlans = plansByLiability.get(liability.id) ?? [];
                const pct = totalLiabilities > 0 ? (liability.balance / totalLiabilities) * 100 : 0;

                return (
                  <article className="entity-card liability-card" key={liability.id}>
                    <div className="entity-top">
                      <div className="entity-top-left">
                        <IconTile icon={meta.icon} color={meta.color} soft={meta.soft} />
                        <span
                          className="entity-badge"
                          style={{ background: meta.soft, color: meta.color }}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="entity-actions">
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          onClick={() => openModal({ type: 'liability', liability })}
                          aria-label={`编辑${liability.name}`}
                          title="编辑"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm danger"
                          onClick={() => handleDelete(liability.id)}
                          aria-label={`删除${liability.name}`}
                          title="删除"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="entity-title">
                      <h3>{liability.name}</h3>
                      <p className="entity-sub">
                        <Landmark size={13} />
                        {liability.creditor}
                      </p>
                    </div>

                    <div className="entity-value">
                      <span className="entity-value-label">剩余欠款</span>
                      <div className="entity-amount">
                        <Amount value={liability.balance} />
                      </div>
                    </div>

                    <div className="entity-progress">
                      <div className="entity-meta">
                        <span>占全部负债 {formatPercent(liability.balance, totalLiabilities, 1)}</span>
                      </div>
                      <div className="mini-bar">
                        <span
                          style={{
                            width: `${Math.min(100, Math.max(pct, pct > 0 ? 2 : 0))}%`,
                            background: meta.color,
                          }}
                        />
                      </div>
                    </div>

                    <div className="liability-metrics">
                      <div className="metric-box">
                        <span>每月还款额</span>
                        <strong>
                          {liability.monthlyPayment > 0 ? (
                            <Amount value={liability.monthlyPayment} />
                          ) : (
                            '未填写'
                          )}
                        </strong>
                      </div>
                      <div className="metric-box">
                        <span>每月还款日</span>
                        <strong className="metric-inline">
                          <CalendarDays size={13} />
                          每月 {liability.dueDay} 日
                        </strong>
                      </div>
                    </div>

                    {linkedPlans.length > 0 ? (
                      <div className="liability-link-row">
                        <span className="liability-link-info">
                          <ReceiptText size={15} />
                          <span>
                            <strong>{linkedPlans[0].name}</strong>
                            <small>
                              下次 {formatMonthDay(linkedPlans[0].nextDate)}
                              {linkedPlans.length > 1 ? ` · 另有 ${linkedPlans.length - 1} 项` : ''}
                            </small>
                          </span>
                        </span>
                        <button type="button" onClick={() => navigate('plans')}>
                          查看计划
                        </button>
                      </div>
                    ) : liability.monthlyPayment > 0 ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm plan-cta"
                        onClick={() =>
                          openModal({
                            type: 'plan',
                            presetKind: 'repayment',
                            presetLiabilityId: liability.id,
                          })
                        }
                      >
                        <CalendarClock size={15} />
                        生成每月还款计划
                      </button>
                    ) : (
                      <div className="liability-link-row is-muted">
                        <span className="liability-link-info">
                          <ReceiptText size={15} />
                          <span>
                            <strong>尚未设置每月还款</strong>
                            <small>编辑负债填写月供后，可生成还款计划</small>
                          </span>
                        </span>
                      </div>
                    )}

                    {liability.note ? <p className="entity-note">{liability.note}</p> : null}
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
