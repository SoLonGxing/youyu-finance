import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import type { AssetCategory, PlanKind } from '../types';
import { useApp } from '../context/AppContext';
import {
  ASSET_CATEGORIES,
  ASSET_CATEGORY_ORDER,
  ASSET_NATURES,
  ASSET_NATURE_ORDER,
  CYCLE_LABELS,
  PLAN_KINDS,
} from '../data/categories';
import {
  daysUntil,
  dueRelativeLabel,
  formatMonthDay,
  formatMonthDayWithWeek,
} from '../lib/date';
import { formatPercent, planMonthly, sumBy } from '../lib/money';
import { getDueLevel } from '../lib/reminders';
import { Amount, DueChip, EmptyState, IconTile } from '../components/ui';

const LIQUID_CATEGORIES: AssetCategory[] = ['cash', 'bank', 'ewallet'];
const OUTFLOW_KINDS: PlanKind[] = ['expense', 'repayment', 'investment', 'other'];
/** 「下一项待办」只显示 10 天内（含已逾期）的最近一项，更远的不再自动顶上来 */
const NEXT_TODO_WINDOW_DAYS = 10;

interface CategorySlice {
  key: string;
  name: string;
  value: number;
  color: string;
}

/** 非固定资产按资产类别聚合的环形图（与旧分类图同一套图例，仅统计非固定资产） */
function AllocationDonut({ slices, total }: { slices: CategorySlice[]; total: number }) {
  const radius = 66;
  const strokeWidth = 24;
  const size = 180;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;
  const top = slices[0];

  return (
    <div className="donut-wrap">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="donut-svg"
        role="img"
        aria-label="非固定资产类别分布环形图"
      >
        <circle cx={center} cy={center} r={radius} fill="none" stroke="#F0EDE5" strokeWidth={strokeWidth} />
        {slices.map((slice) => {
          const dash = total > 0 ? (slice.value / total) * circumference : 0;
          const gap = slices.length > 1 ? 3 : 0;
          const visible = Math.max(dash - gap, 0);
          const offset = cumulative;
          cumulative += dash;
          return (
            <circle
              key={slice.key}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth={strokeWidth}
              strokeDasharray={slices.length === 1 ? undefined : `${visible} ${circumference - visible}`}
              strokeDashoffset={slices.length === 1 ? 0 : -offset}
              transform={`rotate(-90 ${center} ${center})`}
            />
          );
        })}
      </svg>
      {top && total > 0 ? (
        <div className="donut-center">
          <span>最大占比</span>
          <strong>{formatPercent(top.value, total)}</strong>
          <small title={top.name}>{top.name}</small>
        </div>
      ) : null}
    </div>
  );
}

export function Dashboard() {
  const {
    data,
    today,
    reminderItems,
    openModal,
    markPlanExecuted,
    navigate,
    togglePrivacy,
  } = useApp();
  const privacyMode = data.settings.privacyMode;

  const totalAssets = sumBy(data.assets, (asset) => asset.balance);
  const totalLiabilities = sumBy(data.liabilities, (liability) => liability.balance);
  const netWorth = totalAssets - totalLiabilities;
  const liquidAssets = sumBy(
    data.assets.filter((asset) => LIQUID_CATEGORIES.includes(asset.category)),
    (asset) => asset.balance,
  );
  const outflowPlans = data.plans.filter((plan) => PLAN_KINDS[plan.kind].direction === 'outflow');
  const incomePlans = data.plans.filter((plan) => plan.kind === 'income');
  const monthlyOutflow = sumBy(outflowPlans, planMonthly);
  const monthlyIncome = sumBy(incomePlans, planMonthly);

  const sortedPlans = data.plans
    .map((plan) => ({ plan, daysLeft: daysUntil(plan.nextDate, today) }))
    .sort(
      (a, b) =>
        a.plan.nextDate.localeCompare(b.plan.nextDate) ||
        a.plan.name.localeCompare(b.plan.name, 'zh-CN'),
    );
  const nextCandidate = sortedPlans.find((item) => item.daysLeft <= NEXT_TODO_WINDOW_DAYS);
  const nextFar = sortedPlans[0];
  const within30 = sortedPlans.filter((item) => item.daysLeft >= 0 && item.daysLeft <= 30);
  const next7 = sortedPlans.filter((item) => item.daysLeft <= 7);
  const next7Outflow = sumBy(
    next7.filter((item) => PLAN_KINDS[item.plan.kind].direction === 'outflow'),
    (item) => item.plan.amount,
  );
  const overdueCount = sortedPlans.filter((item) => item.daysLeft < 0).length;

  // 固定资产 / 非固定资产拆分：环形图只统计非固定资产（按资产类别分布），底部拆分按全部资产统计
  const fixedAssets = sumBy(
    data.assets.filter((asset) => asset.nature === 'fixed'),
    (asset) => asset.balance,
  );
  const nonFixedList = data.assets.filter((asset) => asset.nature === 'nonfixed');
  const nonFixedAssets = sumBy(nonFixedList, (asset) => asset.balance);
  const nonFixedCategoryTotals = new Map<AssetCategory, number>();
  nonFixedList.forEach((asset) => {
    nonFixedCategoryTotals.set(
      asset.category,
      (nonFixedCategoryTotals.get(asset.category) ?? 0) + asset.balance,
    );
  });
  const nonFixedSlices: CategorySlice[] = ASSET_CATEGORY_ORDER.map((category) => ({
    key: category,
    name: ASSET_CATEGORIES[category].label,
    value: nonFixedCategoryTotals.get(category) ?? 0,
    color: ASSET_CATEGORIES[category].color,
  }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
  const nonFixedSlicesTotal = sumBy(nonFixedSlices, (item) => item.value);

  const outflowByKind = OUTFLOW_KINDS.map((kind) => ({
    kind,
    meta: PLAN_KINDS[kind],
    value: sumBy(outflowPlans.filter((plan) => plan.kind === kind), planMonthly),
  }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
  const topOutflow = outflowByKind[0];

  const insights: ReactNode[] = [];
  if (monthlyOutflow > 0) {
    const months = liquidAssets / monthlyOutflow;
    insights.push(
      <>
        <strong>流动资金可覆盖 {months.toFixed(1)} 个月固定支出。</strong>
        现金、银行卡和电子钱包合计 <Amount value={liquidAssets} />，月均固定支出 <Amount value={monthlyOutflow} />。
      </>,
    );
  } else if (liquidAssets > 0) {
    insights.push(
      <>
        <strong>还没有固定支出计划。</strong>
        目前流动资金 <Amount value={liquidAssets} />，可以灵活安排。
      </>,
    );
  } else {
    insights.push(<>还没有流动资金与固定支出记录，添加银行卡或周期计划后，这里会给出覆盖月数。</>);
  }

  if (topOutflow) {
    insights.push(
      <>
        <strong>「{topOutflow.meta.label}」是最大的固定支出。</strong>
        月均 <Amount value={topOutflow.value} />，占固定支出的 {formatPercent(topOutflow.value, monthlyOutflow)}。
      </>,
    );
  }

  if (next7.length === 0) {
    insights.push(<>未来 7 天没有待办事项，可以安心安排其他事情。</>);
  } else {
    insights.push(
      <>
        <strong>
          {overdueCount > 0 ? `当前有 ${overdueCount} 笔已逾期，` : ''}
          未来 7 天共有 {next7.length} 笔待办。
        </strong>
        其中支出、还款与定投合计 <Amount value={next7Outflow} />，记得按时处理。
      </>,
    );
  }

  if (monthlyIncome > 0) {
    insights.push(
      <>
        <strong>
          周期收入可覆盖 {monthlyOutflow > 0 ? `${(monthlyIncome / monthlyOutflow).toFixed(1)} 倍` : '全部固定支出'}。
        </strong>
        计划月均收入 <Amount value={monthlyIncome} />，不含临时手动收入。
      </>,
    );
  }

  const nextMeta = nextCandidate ? PLAN_KINDS[nextCandidate.plan.kind] : null;
  const nextLevel = nextCandidate ? getDueLevel(nextCandidate.plan, nextCandidate.daysLeft) : null;
  const recentPlans = sortedPlans.slice(0, 5);

  return (
    <div className="dashboard">
      <div className="dash-top">
        <section className="hero-card" aria-label="净资产概览">
          <div className="hero-top">
            <div>
              <div className="hero-label">
                净资产
                <span className="hero-formula">资产 − 负债</span>
              </div>
              <div className="hero-amount">
                <Amount value={netWorth} />
              </div>
              <div className="hero-breakdown">
                <span>
                  总资产 <Amount value={totalAssets} />
                </span>
                <i aria-hidden="true" />
                <span>
                  总负债 <Amount value={totalLiabilities} />
                </span>
              </div>
            </div>
            <div className="hero-tools">
              <button
                type="button"
                className="hero-icon-btn"
                onClick={togglePrivacy}
                aria-label={privacyMode ? '显示金额' : '隐藏金额'}
                title={privacyMode ? '显示金额' : '隐藏金额'}
              >
                {privacyMode ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
              <button type="button" className="hero-link" onClick={() => navigate('assets')}>
                资产明细
                <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          <div className="hero-stats">
            <div className="hero-stat">
              <span>月均固定支出</span>
              <strong>
                <Amount value={monthlyOutflow} />
              </strong>
            </div>
            <div className="hero-stat">
              <span>30 天内待办</span>
              <strong>{within30.length} 笔</strong>
            </div>
            <div className="hero-stat">
              <span>待处理提醒</span>
              <strong>{reminderItems.length > 0 ? `${reminderItems.length} 项` : '无'}</strong>
            </div>
          </div>
        </section>

        <section className="card next-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">下一项待办</h2>
              <p className="card-sub">仅显示 10 天内的待办（含逾期）</p>
            </div>
            {nextCandidate && nextMeta ? (
              <span
                className="next-kind-tag"
                style={{ background: nextMeta.soft, color: nextMeta.color }}
              >
                {nextMeta.label}
              </span>
            ) : null}
          </div>

          {nextCandidate && nextMeta && nextLevel ? (
            <>
              <div className="next-main">
                <IconTile
                  icon={nextMeta.icon}
                  color={nextMeta.color}
                  soft={nextMeta.soft}
                  size="lg"
                />
                <div className="next-info">
                  <div className="next-head">
                    <h3>{nextCandidate.plan.name}</h3>
                    <span className="next-amount">
                      <Amount value={nextCandidate.plan.amount} />
                    </span>
                  </div>
                  <p className="next-meta">
                    {formatMonthDayWithWeek(nextCandidate.plan.nextDate)} ·{' '}
                    {CYCLE_LABELS[nextCandidate.plan.cycle]}
                  </p>
                </div>
              </div>
              <div className="next-status">
                <DueChip level={nextLevel} daysLeft={nextCandidate.daysLeft} />
                <span className="next-note">
                  {nextCandidate.plan.note ||
                    `${dueRelativeLabel(nextCandidate.daysLeft)}，记得处理`}
                </span>
              </div>
              <div className="next-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => markPlanExecuted(nextCandidate.plan.id)}
                >
                  <Check size={16} strokeWidth={2.5} />
                  {nextMeta.doneLabel}
                </button>
              </div>
            </>
          ) : nextFar ? (
            <EmptyState
              compact
              icon={CalendarClock}
              title="未来 10 天没有待办"
              description={`最近的一项是「${nextFar.plan.name}」（${formatMonthDay(nextFar.plan.nextDate)}，${nextFar.daysLeft} 天后），更远的计划可在「周期计划」里查看。`}
            />
          ) : (
            <EmptyState
              compact
              icon={CalendarClock}
              title="还没有周期计划"
              description="把房贷、定投、房租和固定收入记下来，我们帮你盯着日期。"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal({ type: 'plan' })}
                >
                  添加周期计划
                </button>
              }
            />
          )}
        </section>
      </div>

      <div className="dash-row-2">
        <section className="card allocation-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">非固定资产分布</h2>
              <p className="card-sub">按资产类别统计非固定资产，下方为全部资产拆分</p>
            </div>
            <button type="button" className="link-btn" onClick={() => navigate('assets')}>
              管理资产
              <ChevronRight size={14} />
            </button>
          </div>

          {data.assets.length > 0 ? (
            <>
              {nonFixedSlices.length > 0 ? (
                <div className="allocation-body">
                  <AllocationDonut slices={nonFixedSlices} total={nonFixedSlicesTotal} />
                  <ul className="legend" aria-label="非固定资产类别明细">
                    {nonFixedSlices.map((slice) => (
                      <li key={slice.key} className="legend-row">
                        <span className="legend-dot" style={{ background: slice.color }} />
                        <span className="legend-name" title={slice.name}>
                          {slice.name}
                        </span>
                        <span className="legend-pct">
                          {formatPercent(slice.value, nonFixedSlicesTotal)}
                        </span>
                        <span className="legend-amount">
                          <Amount value={slice.value} decimals={0} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <EmptyState
                  compact
                  icon={CalendarClock}
                  title={nonFixedList.length === 0 ? '还没有非固定资产记录' : '非固定资产暂无金额'}
                  description={
                    nonFixedList.length === 0
                      ? '当前资产均为固定资产，添加非固定资产后会在这里按类别展示分布。'
                      : '非固定资产余额均为 0，更新余额后会在这里按类别展示分布。'
                  }
                  action={
                    nonFixedList.length === 0 ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openModal({ type: 'asset' })}
                      >
                        添加资产
                      </button>
                    ) : undefined
                  }
                />
              )}
              <div className="nature-split" aria-label="全部资产的固定资产与非固定资产拆分">
                <div className="nature-split-title">全部资产拆分</div>
                <div className="nature-split-bar" aria-hidden="true">
                  {fixedAssets > 0 ? (
                    <span
                      style={{
                        width: `${(fixedAssets / totalAssets) * 100}%`,
                        background: ASSET_NATURES.fixed.color,
                      }}
                    />
                  ) : null}
                  {nonFixedAssets > 0 ? (
                    <span
                      style={{
                        width: `${(nonFixedAssets / totalAssets) * 100}%`,
                        background: ASSET_NATURES.nonfixed.color,
                      }}
                    />
                  ) : null}
                </div>
                <div className="nature-split-items">
                  {ASSET_NATURE_ORDER.map((key) => {
                    const meta = ASSET_NATURES[key];
                    const value = key === 'fixed' ? fixedAssets : nonFixedAssets;
                    return (
                      <div key={key} className="nature-split-item">
                        <span className="legend-dot" style={{ background: meta.color }} />
                        <span className="nature-split-name">{meta.label}</span>
                        <strong className="nature-split-amount">
                          <Amount value={value} decimals={0} />
                        </strong>
                        <span className="nature-split-pct">{formatPercent(value, totalAssets)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              compact
              icon={CalendarClock}
              title="还没有资产记录"
              description="添加第一笔资产后，这里会按类别展示非固定资产分布与全部资产拆分。"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal({ type: 'asset' })}
                >
                  添加资产
                </button>
              }
            />
          )}
        </section>

        <section className="card upcoming-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">近期计划</h2>
              <p className="card-sub">
                {data.plans.length > 0
                  ? `共 ${data.plans.length} 项 · 按下次日期由近到远`
                  : '记录周期事项，到期前自动提醒'}
              </p>
            </div>
            {data.plans.length > 0 ? (
              <button type="button" className="link-btn" onClick={() => navigate('plans')}>
                查看全部
                <ChevronRight size={14} />
              </button>
            ) : null}
          </div>

          {recentPlans.length > 0 ? (
            <div className="upcoming-list">
              {recentPlans.map(({ plan, daysLeft }) => {
                const meta = PLAN_KINDS[plan.kind];
                const level = getDueLevel(plan, daysLeft);
                return (
                  <div className="upcoming-row" key={plan.id}>
                    <IconTile icon={meta.icon} color={meta.color} soft={meta.soft} />
                    <div className="upcoming-main">
                      <strong>{plan.name}</strong>
                      <span>
                        {meta.label} · {CYCLE_LABELS[plan.cycle]} · {formatMonthDay(plan.nextDate)}
                      </span>
                    </div>
                    <div className="upcoming-side">
                      <span className="upcoming-amount">
                        <Amount value={plan.amount} />
                      </span>
                      <DueChip level={level} daysLeft={daysLeft} />
                    </div>
                    <button
                      type="button"
                      className="row-check"
                      onClick={() => markPlanExecuted(plan.id)}
                      aria-label={`标记「${plan.name}」为${meta.doneLabel}`}
                      title={`标记为${meta.doneLabel}`}
                    >
                      <Check size={16} strokeWidth={2.5} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              compact
              icon={CalendarClock}
              title="暂无安排"
              description="添加第一项周期计划后，近期事项会显示在这里。"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal({ type: 'plan' })}
                >
                  添加周期计划
                </button>
              }
            />
          )}
        </section>
      </div>

      <div className="dash-row-3">
        <section className="card outflow-card">
          <div className="card-head">
            <div>
              <h2 className="card-title">固定支出构成</h2>
              <p className="card-sub">按周期折算为月均，不含收入类计划</p>
            </div>
            <div className="outflow-total">
              <span>月均合计</span>
              <strong>
                <Amount value={monthlyOutflow} />
              </strong>
            </div>
          </div>

          {outflowByKind.length > 0 ? (
            <div className="outflow-list">
              {outflowByKind.map((item) => {
                const pct = monthlyOutflow > 0 ? (item.value / monthlyOutflow) * 100 : 0;
                return (
                  <div className="outflow-row" key={item.kind}>
                    <div className="outflow-row-head">
                      <span className="outflow-name">
                        <span
                          className="outflow-dot"
                          style={{ background: item.meta.color }}
                          aria-hidden="true"
                        />
                        {item.meta.label}
                      </span>
                      <span className="outflow-values">
                        <strong>
                          <Amount value={item.value} />
                        </strong>
                        <small>{Math.round(pct)}%</small>
                      </span>
                    </div>
                    <div className="outflow-bar">
                      <span
                        style={{
                          width: `${Math.max(pct, 3)}%`,
                          background: item.meta.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              compact
              icon={CalendarClock}
              title="暂无固定支出"
              description="添加房租、房贷还款或定投计划后，这里会展示构成。"
            />
          )}
        </section>

        <section className="card insight-card">
          <div className="card-head">
            <div>
              <h2 className="card-title insight-title">
                <Sparkles size={17} />
                小余观察
              </h2>
              <p className="card-sub">根据现有数据自动生成，不构成投资建议</p>
            </div>
          </div>
          <ol className="insight-list">
            {insights.map((content, index) => (
              <li key={index} className="insight-item">
                <span className="insight-num">{String(index + 1).padStart(2, '0')}</span>
                <p>{content}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
