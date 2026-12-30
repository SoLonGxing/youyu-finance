import { useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Pencil,
  Plus,
  ReceiptText,
  Repeat,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import type { FlowRecord, PlanKind } from '../types';
import { useApp } from '../context/AppContext';
import { PLAN_KINDS, PLAN_KIND_ORDER } from '../data/categories';
import {
  dateGroupLabel,
  formatMonthDay,
  isSameMonth,
} from '../lib/date';
import { sumBy } from '../lib/money';
import { Amount, EmptyState, IconTile } from '../components/ui';

export function Records() {
  const {
    data,
    today,
    openModal,
    requestConfirm,
    deleteRecord,
  } = useApp();
  const [kindFilter, setKindFilter] = useState<PlanKind | 'all'>('all');

  const records = data.records;
  const sortedRecords = records
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const monthRecords = sortedRecords.filter((record) => isSameMonth(record.date, today));
  const monthIncome = sumBy(
    monthRecords.filter((record) => record.kind === 'income'),
    (record) => record.amount,
  );
  const monthOutflow = sumBy(
    monthRecords.filter((record) => record.kind !== 'income'),
    (record) => record.amount,
  );
  const monthBalance = monthIncome - monthOutflow;

  const kindCount = (kind: PlanKind) => records.filter((record) => record.kind === kind).length;
  const visibleKinds = PLAN_KIND_ORDER.filter(
    (kind) => kindCount(kind) > 0 || kindFilter === kind,
  );

  const filteredRecords = sortedRecords.filter(
    (record) => kindFilter === 'all' || record.kind === kindFilter,
  );
  const filteredIncome = sumBy(
    filteredRecords.filter((record) => record.kind === 'income'),
    (record) => record.amount,
  );
  const filteredOutflow = sumBy(
    filteredRecords.filter((record) => record.kind !== 'income'),
    (record) => record.amount,
  );
  const hasFilter = kindFilter !== 'all';

  const groups: { date: string; items: FlowRecord[] }[] = [];
  filteredRecords.forEach((record) => {
    const last = groups[groups.length - 1];
    if (last && last.date === record.date) {
      last.items.push(record);
    } else {
      groups.push({ date: record.date, items: [record] });
    }
  });

  const handleDeleteRecord = (record: FlowRecord) => {
    if (record.source !== 'manual') return;
    const title = `${record.category || '手动'}收入`;
    requestConfirm({
      title: '删除这条收入记录？',
      description: `「${title}」${record.note ? `（${record.note}）` : ''} 将从收入流水中移除，记录页的本月统计会同步更新。删除后无法恢复。`,
      confirmLabel: '删除记录',
      tone: 'danger',
      onConfirm: () => deleteRecord(record.id),
    });
  };

  return (
    <div className="page-stack">
      <div className="summary-grid">
        <div className="stat-card accent">
          <div className="stat-head">
            <span className="stat-label">本月已记录收入</span>
            <span className="stat-icon" style={{ background: '#E6F0EB', color: '#1F6B54' }}>
              <Banknote size={17} />
            </span>
          </div>
          <div className="stat-value">
            <Amount value={monthIncome} />
          </div>
          <div className="stat-sub">手动收入与已执行的收入计划</div>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">本月流出</span>
            <span className="stat-icon" style={{ background: '#FAEEE2', color: '#C07A36' }}>
              <TrendingDown size={17} />
            </span>
          </div>
          <div className="stat-value">
            <Amount value={monthOutflow} />
          </div>
          <div className="stat-sub">已执行的支出、还款、定投与其他事项</div>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span className="stat-label">本月流水结余</span>
            <span className="stat-icon" style={{ background: '#FAF1DF', color: '#B88327' }}>
              <Wallet size={17} />
            </span>
          </div>
          <div className={`stat-value ${monthBalance < 0 ? 'is-negative' : ''}`}>
            <Amount value={monthBalance} />
          </div>
          <div className="stat-sub">只统计已记录流水，不含未来计划</div>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="card empty-card">
          <EmptyState
            icon={ReceiptText}
            title="还没有流水记录"
            description="收到工资、奖金、分红时记一笔收入；在「周期计划」里点「已支出 / 已还款 / 已入账」，执行记录也会出现在这里。"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openModal({ type: 'income' })}
              >
                <Plus size={16} />
                记一笔收入
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="filters-panel">
            <div className="filter-line">
              <span className="filter-label">流水类型</span>
              <div className="chip-row scroll-mobile">
                <button
                  type="button"
                  className={`chip ${kindFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setKindFilter('all')}
                >
                  全部
                  <span className="chip-count">{records.length}</span>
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
          </div>

          <div className="section-bar">
            <div>
              <h2 className="section-title">流水明细</h2>
              <p className="section-sub">
                共 {filteredRecords.length} 笔{hasFilter ? '（已筛选）' : ''} · 收入{' '}
                <Amount value={filteredIncome} /> · 流出 <Amount value={filteredOutflow} />
              </p>
            </div>
            <div className="section-actions">
              {hasFilter ? (
                <button type="button" className="link-btn" onClick={() => setKindFilter('all')}>
                  重置筛选
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openModal({ type: 'income' })}
              >
                <Plus size={15} />
                记一笔收入
              </button>
            </div>
          </div>

          {groups.length === 0 ? (
            <div className="card empty-card">
              <EmptyState
                compact
                icon={SlidersHorizontal}
                title="这个类型下还没有流水"
                description="换一个流水类型看看，或者重置筛选条件。"
                action={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setKindFilter('all')}
                  >
                    重置筛选
                  </button>
                }
              />
            </div>
          ) : (
            groups.map((group) => {
              const dayIncome = sumBy(
                group.items.filter((item) => item.kind === 'income'),
                (item) => item.amount,
              );
              const dayOutflow = sumBy(
                group.items.filter((item) => item.kind !== 'income'),
                (item) => item.amount,
              );

              return (
                <section className="record-group" key={group.date}>
                  <div className="record-group-head">
                    <span>{dateGroupLabel(group.date, today)}</span>
                    <span className="record-group-total">
                      {dayIncome > 0 ? (
                        <span className="is-in">
                          +<Amount value={dayIncome} />
                        </span>
                      ) : null}
                      {dayOutflow > 0 ? (
                        <span className="is-out">
                          -<Amount value={dayOutflow} />
                        </span>
                      ) : null}
                    </span>
                  </div>

                  <div className="record-list">
                    {group.items.map((record) => {
                      const meta = PLAN_KINDS[record.kind];
                      const isManual = record.source === 'manual';
                      const isIncome = record.kind === 'income';
                      const title = isManual
                        ? `${record.category || '其他'}收入`
                        : record.planName ?? `${meta.label}记录`;

                      return (
                        <div className="record-row" key={record.id}>
                          <IconTile
                            icon={isManual ? Banknote : meta.icon}
                            color={isManual ? '#1F6B54' : meta.color}
                            soft={isManual ? '#E6F0EB' : meta.soft}
                          />

                          <div className="record-main">
                            <div className="record-title-line">
                              <strong>{title}</strong>
                              {isManual ? (
                                <span className="record-source-tag is-manual">手动记录</span>
                              ) : (
                                <span className="record-source-tag is-plan">
                                  <Repeat size={11} />
                                  周期计划执行
                                </span>
                              )}
                            </div>
                            <div className="record-sub">
                              {!isManual ? (
                                <span>
                                  原定 {record.dueDate ? formatMonthDay(record.dueDate) : '—'} 执行
                                </span>
                              ) : null}
                              {isManual && record.category ? (
                                <span>分类：{record.category}</span>
                              ) : null}
                              {!isManual ? <span>类型：{meta.label}</span> : null}
                              {record.note ? <span className="record-note">{record.note}</span> : null}
                            </div>
                          </div>

                          <div className={`record-amount ${isIncome ? 'is-in' : 'is-out'}`}>
                            {isIncome ? '+' : '-'}
                            <Amount value={record.amount} />
                          </div>

                          {isManual ? (
                            <div className="record-actions">
                              <button
                                type="button"
                                className="icon-btn icon-btn-sm"
                                onClick={() => openModal({ type: 'income', record })}
                                aria-label={`编辑${title}`}
                                title="编辑收入"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn icon-btn-sm danger"
                                onClick={() => handleDeleteRecord(record)}
                                aria-label={`删除${title}`}
                                title="删除收入"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          ) : (
                            <span className="record-lock" title="由周期计划执行自动生成，如需撤销请在执行时使用「撤销」">
                              <CheckCircle2 size={16} />
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </>
      )}
    </div>
  );
}
