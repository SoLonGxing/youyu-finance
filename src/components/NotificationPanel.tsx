import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellRing,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Info,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CYCLE_LABELS, PLAN_KINDS } from '../data/categories';
import { formatMonthDay, formatMonthDayWithWeek } from '../lib/date';
import { Amount, DueChip, EmptyState, IconTile } from './ui';

export function NotificationPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const {
    data,
    reminderItems,
    permission,
    setBrowserNotify,
    markPlanExecuted,
    exportCalendar,
    navigate,
    openModal,
  } = useApp();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const reminderIds = new Set(reminderItems.map((item) => item.plan.id));
  const upcoming = data.plans
    .filter((plan) => !reminderIds.has(plan.id))
    .slice()
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, 3);

  const renderNotifyBanner = () => {
    if (permission === 'unsupported') {
      return (
        <div className="drawer-notify is-muted">
          <span className="drawer-notify-icon">
            <Info size={17} />
          </span>
          <div>
            <strong>浏览器通知不可用</strong>
            <p>当前浏览器不支持系统通知，可导出日历到手机日历获得提醒。</p>
          </div>
        </div>
      );
    }
    if (permission === 'denied') {
      return (
        <div className="drawer-notify is-warn">
          <span className="drawer-notify-icon">
            <ShieldAlert size={17} />
          </span>
          <div>
            <strong>通知权限已被拒绝</strong>
            <p>请在浏览器的网站设置中允许通知；也可以直接导出日历提醒。</p>
          </div>
        </div>
      );
    }
    if (data.settings.browserNotifyEnabled && permission === 'granted') {
      return (
        <div className="drawer-notify is-on">
          <span className="drawer-notify-icon">
            <CheckCircle2 size={17} />
          </span>
          <div>
            <strong>浏览器通知已开启</strong>
            <p>页面打开时，进入提醒期的计划会推送到系统通知。</p>
          </div>
        </div>
      );
    }
    return (
      <div className="drawer-notify">
        <span className="drawer-notify-icon">
          <BellRing size={17} />
        </span>
        <div>
          <strong>开启浏览器通知</strong>
          <p>页面打开时，进入提醒期的计划会推送到系统通知。</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={() => {
            void setBrowserNotify(true);
          }}
        >
          开启
        </button>
      </div>
    );
  };

  return createPortal(
    <div
      className="drawer-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="提醒中心">
        <header className="drawer-head">
          <div>
            <div className="drawer-eyebrow">
              <span className="eyebrow-dot" />
              提醒中心
            </div>
            <h2>{reminderItems.length > 0 ? '需要留意的事项' : '一切都在计划中'}</h2>
            <p>
              {reminderItems.length > 0
                ? `有 ${reminderItems.length} 项计划已进入提醒期`
                : '暂时没有进入提醒期的计划'}
            </p>
          </div>
          <button type="button" className="icon-btn drawer-close" onClick={onClose} aria-label="关闭提醒中心">
            <X size={18} />
          </button>
        </header>

        <div className="drawer-body">
          {renderNotifyBanner()}

          {data.plans.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="还没有周期计划"
              description="把房租、还款、定投和固定收入记下来，到期前这里会提醒你。"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    onClose();
                    openModal({ type: 'plan' });
                  }}
                >
                  添加周期计划
                </button>
              }
            />
          ) : (
            <>
              <div className="drawer-section-head">
                <span>现在需要处理</span>
                <span className="drawer-count">{reminderItems.length}</span>
              </div>

              {reminderItems.length === 0 ? (
                <div className="reminder-empty">
                  <span className="reminder-empty-icon">
                    <Bell size={19} />
                  </span>
                  <div>
                    <strong>暂时没有需要处理的提醒</strong>
                    <p>开启提醒的计划会在到期前出现在这里。</p>
                  </div>
                </div>
              ) : (
                reminderItems.map(({ plan, daysLeft, level }) => {
                  const meta = PLAN_KINDS[plan.kind];
                  return (
                    <article key={plan.id} className={`reminder-card ${level === 'overdue' ? 'is-overdue' : ''}`}>
                      <IconTile icon={meta.icon} color={meta.color} soft={meta.soft} />
                      <div className="reminder-card-main">
                        <div className="reminder-card-top">
                          <strong>{plan.name}</strong>
                          <span className="reminder-amount">
                            <Amount value={plan.amount} />
                          </span>
                        </div>
                        <div className="reminder-card-meta">
                          {meta.label} · {CYCLE_LABELS[plan.cycle]} · {formatMonthDay(plan.nextDate)}
                        </div>
                        <div className="reminder-card-foot">
                          <DueChip level={level} daysLeft={daysLeft} />
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => markPlanExecuted(plan.id)}
                          >
                            <Check size={14} strokeWidth={2.5} />
                            {meta.doneLabel}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}

              {upcoming.length > 0 ? (
                <>
                  <div className="drawer-section-head drawer-section-next">
                    <span>接下来的安排</span>
                  </div>
                  <div className="drawer-upcoming">
                    {upcoming.map((plan) => {
                      const meta = PLAN_KINDS[plan.kind];
                      return (
                        <div key={plan.id} className="drawer-upcoming-row">
                          <span className="drawer-upcoming-date">
                            <strong>{formatMonthDay(plan.nextDate)}</strong>
                            <small>{formatMonthDayWithWeek(plan.nextDate).split(' ')[1]}</small>
                          </span>
                          <IconTile icon={meta.icon} color={meta.color} soft={meta.soft} size="sm" />
                          <span className="drawer-upcoming-name">{plan.name}</span>
                          <span className="drawer-upcoming-amount">
                            <Amount value={plan.amount} />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>

        <footer className="drawer-foot">
          <button type="button" className="btn btn-primary drawer-cal-btn" onClick={exportCalendar}>
            <CalendarDays size={16} />
            导出日历提醒
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClose();
              navigate('plans');
            }}
          >
            管理计划
            <ChevronRight size={15} />
          </button>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
