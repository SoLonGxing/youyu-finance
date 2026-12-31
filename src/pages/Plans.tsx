import { useState } from 'react';
import {
  BellRing,
  BellOff,
  CalendarClock,
  CalendarDays,
  Check,
  Landmark,
  Pencil,
  Plus,
  Repeat,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { PlanKind } from '../types';
import { useApp } from '../context/AppContext';
import {
  CYCLE_LABELS,
  PLAN_KINDS,
  PLAN_KIND_ORDER,
  reminderDaysLabel,
} from '../data/categories';
import {
  dueRelativeLabel,
  daysUntil,
  formatMonthDayWithWeek,
} from '../lib/date';
import { formatMoney, planMonthly, sumBy } from '../lib/money';
import { getDueLevel } from '../lib/reminders';
import { Amount, DueChip, EmptyState, IconTile } from '../components/ui';

const OUTFLOW_KINDS: PlanKind[] = ['expense', 'repayment', 'investment', 'other'];

export function Plans() {
  const {
    data,
    today,
    openModal,
    requestConfirm,
    deletePlan,
    markPlanExecuted,
  } = useApp();
  const [kindFilter, setKindFilter] = useState<PlanKind | 'all'>('all');
  const [reminderOnly, setReminderOnly] = useState(false);

  const plans = data.plans;
  const outflowPlans = plans.filter((plan) => OUTFLOW_KINDS.includes(plan.kind));
  const incomePlans = plans.filter((plan) => plan.kind === 'income');
  const monthlyOutflow = sumBy(outflowPlans, planMonthly);
  const monthlyIncome = sumBy(incomePlans, planMonthly);

  const liabilityNameById = new Map(data.liabilities.map((item) => [item.id, item.name]));

  const sortedPlans = plans
    .map((plan) => {
      const daysLeft = daysUntil(plan.nextDate, today);
      return {
        plan,
        daysLeft,
        level: getDueLevel(plan, daysLeft),
        inReminderWindow: plan.reminderEnabled && daysLeft <= plan.reminderDays,
      };
    })
    .sort(
      (a, b) =>
        a.plan.nextDate.localeCompare(b.plan.nextDate) ||
        a.plan.name.localeCompare(b.plan.name, 'zh-CN'),
    );

  const reminderCount = sortedPlans.filter((item) => item.inReminderWindow).length;

  const kindCount = (kind: PlanKind) => plans.filter((plan) => plan.kind === kind).length;

  const visibleKinds = PLAN_KIND_ORDER.filter(
    (kind) => kindCount(kind) > 0 || kindFilter === kind,
  );

  const filteredItems = sortedPlans
    .filter((item) => kindFilter === 'all' || item.plan.kind === kindFilter)
    .filter((item) => !reminderOnly || item.inReminderWindow);

  const hasFilter = kindFilter !== 'all' || reminderOnly;
  const filteredTotal = sumBy(filteredItems, (item) => planMonthly(item.plan));

  const resetFilters = () => {
    setKindFilter('all');
    setReminderOnly(false);
  };

  const handleDelete = (planId: string) => {
    const target = plans.find((plan) => plan.id === planId);
    if (!target) return;
    const linkedLiability = target.linkedLiabilityId
      ? data.liabilities.find((item) => item.id === target.linkedLiabilityId)
      : undefined;
    requestConfirm({
      title: '删除这项周期计划？',
      description: linkedLiability
        ? `「${target.name}」是负债「${linkedLiability.name}」的还款计划。删除后负债余额不受影响，但会失去这条还款提醒；之后编辑保存该负债时会重新生成还款计划。由它产生的历史流水记录会继续保留，删除后无法恢复。`
        : `「${target.name}」将不再出现在计划列表和提醒中。由它产生的历史流水记录会继续保留，删除后无法恢复。`,
      confirmLabel: '删除计划',
      tone: 'danger',
      onConfirm: () => deletePlan(target.id),
    });
  };

  return (
    <div className="page-stack">
      <div className="summary-grid">
        <div className="stat-card accent">
          <div className="stat-head">
            <span className="stat-label">周期计划</span>
            <span className="stat-icon" style={{ background: '#E6F0EB', color: '#1F6B54' }}>
              <CalendarClock size={17} />
            </span>
          </div>
          <div className="stat-value">
            {plans.length}
            <span className="stat-unit"> 项</span>
          </div>
          <div className="stat-sub">
            {reminderCount > 0 ? `${reminderCount} 项已进入提醒期` : '暂无进入提醒期的计划'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">月均固定支出</span>
            <span className="stat-icon" style={{ background: '#FAEEE2', color: '#C07A36' }}>
              <TrendingDown size={17} />
            </span>
          </div>
          <div className="stat-value">
            <Amount value={monthlyOutflow} />
          </div>
          <div className="stat-sub">支出、还款、定投与其他事项折算</div>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">月均计划收入</span>
            <span className="stat-icon" style={{ background: '#EAF1F9', color: '#3F6FA8' }}>
              <TrendingUp size={17} />
            </span>
          </div>
          <div className="stat-value">
            <Amount value={monthlyIncome} />
          </div>
          <div className="stat-sub">仅统计周期性收入计划</div>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="card empty-card">
          <EmptyState
            icon={CalendarClock}
            title="还没有周期计划"
            description="把房租、话费、房贷还款、基金定投和固定工资记下来，到期前会自动出现在提醒中心，也能导出到手机日历。"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openModal({ type: 'plan' })}
              >
                <Plus size={16} />
                添加第一项计划
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="filters-panel">
            <div className="filter-line">
              <span className="filter-label">计划类型</span>
              <div className="chip-row scroll-mobile">
                <button
                  type="button"
                  className={`chip ${kindFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setKindFilter('all')}
                >
                  全部
                  <span className="chip-count">{plans.length}</span>
                </button>
                {visibleKinds.map((kind) => {
                  const meta = PLAN_KINDS[kind];
                  return (
                    <button
                      key={kind}
                      type="button"
                      className={`chip ${kindFilter === kind ? 'active' : ''}`}
                      onClick={() => setKindFilter(kind)}
                    >
                      {meta.label}
                      <span className="chip-count">{kindCount(kind)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="filter-line filter-line-sub">
              <span className="filter-label">提醒状态</span>
              <div className="filter-controls">
                <button
                  type="button"
                  className={`chip ${reminderOnly ? 'active' : ''}`}
                  onClick={() => setReminderOnly((prev) => !prev)}
                  aria-pressed={reminderOnly}
                >
                  <BellRing size={13} />
                  仅看提醒中
                  <span className="chip-count">{reminderCount}</span>
                </button>
                <span className="filter-hint">计划按下次执行日期由近到远排列</span>
              </div>
            </div>
          </div>

          <div className="section-bar">
            <div>
              <h2 className="section-title">全部计划</h2>
              <p className="section-sub">
                共 {filteredItems.length} 项{hasFilter ? '（已筛选）' : ''} · 折合月均{' '}
                <Amount value={filteredTotal} />
              </p>
            </div>
            <div className="section-actions">
              {hasFilter ? (
                <button type="button" className="link-btn" onClick={resetFilters}>
                  重置筛选
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openModal({ type: 'plan' })}
              >
                <Plus size={15} />
                添加计划
              </button>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="card empty-card">
              <EmptyState
                compact
                icon={SlidersHorizontal}
                title="没有符合条件的计划"
                description={
                  reminderOnly
                    ? '当前没有进入提醒期的计划。可以关闭「仅看提醒中」，或切换计划类型。'
                    : '换一个计划类型看看，或者重置筛选条件。'
                }
                action={
                  <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                    重置筛选
                  </button>
                }
              />
            </div>
          ) : (
            <div className="plan-list">
              {filteredItems.map(({ plan, daysLeft, level, inReminderWindow }) => {
                const meta = PLAN_KINDS[plan.kind];
                const monthly = planMonthly(plan);
                const linkedName = plan.linkedLiabilityId
                  ? liabilityNameById.get(plan.linkedLiabilityId)
                  : undefined;
                const showMonthlyHint = plan.cycle !== 'monthly';

                return (
                  <article
                    key={plan.id}
                    className={`plan-row ${level === 'overdue' ? 'is-overdue' : ''}`}
                  >
                    <IconTile icon={meta.icon} color={meta.color} soft={meta.soft} size="lg" />

                    <div className="plan-main">
                      <div className="plan-title-line">
                        <h3>{plan.name}</h3>
                        <span
                          className="entity-badge"
                          style={{ background: meta.soft, color: meta.color }}
                        >
                          {meta.label}
                        </span>
                        {plan.kind === 'repayment' && linkedName ? (
                          <span className="plan-linked-tag">
                            <Landmark size={12} />
                            来自负债 · {linkedName}
                          </span>
                        ) : null}
                      </div>

                      <div className="plan-meta">
                        <span className="plan-meta-item">
                          <Repeat size={13} />
                          {CYCLE_LABELS[plan.cycle]}
                        </span>
                        <span className="plan-meta-item">
                          <CalendarDays size={13} />
                          下次 {formatMonthDayWithWeek(plan.nextDate)}
                        </span>
                        <span className="plan-meta-item">
                          {plan.reminderEnabled
                            ? reminderDaysLabel(plan.reminderDays)
                            : '已关闭提醒'}
                        </span>
                      </div>

                      <div className="plan-chips">
                        <DueChip level={level} daysLeft={daysLeft} />
                        {inReminderWindow && plan.reminderEnabled ? (
                          <span className="plan-reminder-flag">
                            <BellRing size={12} />
                            提醒中
                          </span>
                        ) : null}
                        {!plan.reminderEnabled ? (
                          <span className="plan-muted-flag">
                            <BellOff size={12} />
                            不提醒
                          </span>
                        ) : null}
                        {plan.note ? <span className="plan-note">{plan.note}</span> : null}
                      </div>
                    </div>

                    <div className="plan-right">
                      <div className="plan-amount-box">
                        <div className="plan-amount">
                          <Amount value={plan.amount} />
                        </div>
                        <div className="plan-monthly">
                          {showMonthlyHint
                            ? `约 ${formatMoney(monthly)} / 月`
                            : dueRelativeLabel(daysLeft)}
                        </div>
                      </div>

                      <div className="plan-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm plan-done-btn"
                          onClick={() => markPlanExecuted(plan.id)}
                        >
                          <Check size={15} strokeWidth={2.5} />
                          {meta.doneLabel}
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          onClick={() => openModal({ type: 'plan', plan })}
                          aria-label={`编辑${plan.name}`}
                          title="编辑"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm danger"
                          onClick={() => handleDelete(plan.id)}
                          aria-label={`删除${plan.name}`}
                          title="删除"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
