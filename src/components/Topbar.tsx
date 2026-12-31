import { Bell, Settings2 } from 'lucide-react';
import type { Page } from '../types';
import { useApp } from '../context/AppContext';
import { formatFullDate, greeting } from '../lib/date';
import { Brand } from './Logo';
import { QuickAddMenu } from './QuickAddMenu';

const META: Record<Page, { title: string }> = {
  dashboard: { title: '总览' },
  assets: { title: '资产' },
  liabilities: { title: '负债' },
  plans: { title: '周期计划' },
  records: { title: '记录' },
  settings: { title: '提醒与设置' },
  'asset-detail': { title: '资产详情' },
  'liability-detail': { title: '负债详情' },
};

export function Topbar() {
  const { page, today, navigate, reminderItems, openNotifications } = useApp();
  const meta = META[page];
  const subtitle =
    page === 'dashboard' ? `${formatFullDate(today)} · ${greeting()}` : '';
  const count = reminderItems.length;

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <Brand compact />
      </div>

      <div className="topbar-titles">
        <h1>{meta.title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className="icon-btn bell-button"
          onClick={openNotifications}
          aria-label={count > 0 ? `提醒中心，有 ${count} 项需要留意` : '提醒中心'}
          title="提醒中心"
        >
          <Bell size={19} />
          {count > 0 ? <span className="bell-badge">{count > 9 ? '9+' : count}</span> : null}
        </button>
        <button
          type="button"
          className="icon-btn topbar-settings"
          onClick={() => navigate('settings')}
          aria-label="提醒与设置"
          title="提醒与设置"
        >
          <Settings2 size={19} />
        </button>
        <QuickAddMenu />
      </div>
    </header>
  );
}
