import { ArrowLeft, CalendarClock, CreditCard, Landmark, Pencil, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LIABILITY_CATEGORIES } from '../data/categories';
import { formatMonthDay, formatMonthDayFromIso } from '../lib/date';
import { Amount, EmptyState } from '../components/ui';

/**
 * 负债详情页（隐藏页面，不在侧边栏 / 底部导航中）：
 * 在负债列表点击任意负债卡片进入，查看完整信息并编辑 / 删除。
 */
export function LiabilityDetail({ liabilityId }: { liabilityId: string | null }) {
  const { data, navigate, openModal, requestConfirm, deleteLiability } = useApp();
  const liability = liabilityId
    ? data.liabilities.find((item) => item.id === liabilityId)
    : undefined;
  const meta = liability ? LIABILITY_CATEGORIES[liability.category] : LIABILITY_CATEGORIES.other;
  const linkedPlans = liability
    ? data.plans.filter((plan) => plan.linkedLiabilityId === liability.id)
    : [];

  const handleDelete = () => {
    if (!liability) return;
    if (linkedPlans.length > 0) {
      requestConfirm({
        title: '删除这笔负债？',
        description: `「${liability.name}」将从负债列表移除，总负债与净资产会同步更新。已关联的 ${linkedPlans.length} 项还款计划要如何处理？「一并删除」会同时删除计划；「保留为支出计划」会保留提醒，但转为普通支出、不再关联负债。`,
        confirmLabel: '一并删除',
        tone: 'danger',
        onConfirm: () => {
          deleteLiability(liability.id, 'delete');
          navigate('liabilities');
        },
        alternativeLabel: '保留为支出计划',
        onAlternative: () => {
          deleteLiability(liability.id, 'keep');
          navigate('liabilities');
        },
      });
      return;
    }
    requestConfirm({
      title: '删除这笔负债？',
      description: `「${liability.name}」将从负债列表移除，总负债与净资产会同步更新，删除后无法恢复。`,
      confirmLabel: '删除负债',
      tone: 'danger',
      onConfirm: () => {
        deleteLiability(liability.id);
        navigate('liabilities');
      },
    });
  };

  return (
    <div className="page-stack asset-detail liability-detail">
      <div className="detail-top">
        <button type="button" className="link-btn detail-back" onClick={() => navigate('liabilities')}>
          <ArrowLeft size={16} />
          返回负债列表
        </button>
      </div>

      {liability ? (
        <>
          <section className="card asset-hero-card" aria-label="负债概览">
            <div className="asset-hero-badges">
              <span
                className="entity-badge"
                style={{
                  background: meta.soft,
                  color: meta.color,
                }}
              >
                {meta.label}
              </span>
            </div>

            <h2 className="asset-hero-name">{liability.name}</h2>
            <p className="asset-hero-inst">
              <Landmark size={14} />
              {liability.creditor}
            </p>

            <p className="asset-hero-label">剩余欠款</p>
            <div className="asset-hero-amount">
              <Amount value={liability.balance} />
            </div>

            <div className="asset-hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openModal({ type: 'liability', liability })}
              >
                <Pencil size={15} />
                编辑负债
              </button>
              <button
                type="button"
                className="btn btn-secondary asset-delete-btn"
                onClick={handleDelete}
              >
                <Trash2 size={15} />
                删除负债
              </button>
            </div>
          </section>

          <section className="card detail-card" aria-label="负债信息">
            <h3 className="detail-card-title">负债信息</h3>
            <dl className="detail-list">
              <div className="detail-row">
                <dt>负债类别</dt>
                <dd>{meta.label}</dd>
              </div>
              <div className="detail-row">
                <dt>债权方 / 机构</dt>
                <dd>{liability.creditor}</dd>
              </div>
              <div className="detail-row">
                <dt>剩余欠款</dt>
                <dd>
                  <Amount value={liability.balance} />
                </dd>
              </div>
              <div className="detail-row">
                <dt>每月还款额</dt>
                <dd>
                  {liability.monthlyPayment > 0 ? (
                    <Amount value={liability.monthlyPayment} />
                  ) : (
                    '未填写'
                  )}
                </dd>
              </div>
              <div className="detail-row">
                <dt>每月还款日</dt>
                <dd>每月 {liability.dueDay} 日</dd>
              </div>
              {linkedPlans.length > 0 ? (
                linkedPlans.map((plan) => (
                  <div className="detail-row" key={plan.id}>
                    <dt>还款计划</dt>
                    <dd>
                      {plan.name}
                      <span className="detail-tag">下次 {formatMonthDay(plan.nextDate)}</span>
                    </dd>
                  </div>
                ))
              ) : liability.monthlyPayment > 0 ? (
                <div className="detail-row">
                  <dt>还款计划</dt>
                  <dd>尚未生成</dd>
                </div>
              ) : null}
              {liability.note ? (
                <div className="detail-row">
                  <dt>备注</dt>
                  <dd>{liability.note}</dd>
                </div>
              ) : null}
            </dl>

            {linkedPlans.length > 0 ? (
              <div className="detail-plan-action">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate('plans')}
                >
                  <CalendarClock size={15} />
                  查看还款计划
                </button>
              </div>
            ) : liability.monthlyPayment > 0 ? (
              <div className="detail-plan-action">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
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
              </div>
            ) : null}
          </section>

          <p className="detail-foot">更新于 {formatMonthDayFromIso(liability.updatedAt)}</p>
        </>
      ) : (
        <div className="card empty-card">
          <EmptyState
            icon={CreditCard}
            title="没有找到这笔负债"
            description="它可能已被删除，或者数据已恢复为其他备份。"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate('liabilities')}
              >
                返回负债列表
              </button>
            }
          />
        </div>
      )}
    </div>
  );
}
