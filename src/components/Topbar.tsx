import { Bell, Settings2 } from 'lucide-react';
import type { Page } from '../types';
import { useApp } from '../context/AppContext';
import { formatFullDate, greeting } from '../lib/date';
import { Brand } from './Logo';
import { QuickAddMenu } from './QuickAddMenu';

const META: Record<Page, { title: string; subtitle: string }> = {
  dashboard: { title: '总览', subtitle: '' },
  assets: { title: '资产', subtitle: '先按固定 / 非固定，再看对应类别和机构' },
  liabilities: { title: '负债', subtitle: '如实记录欠款，才能算清真正的净资产' },
  plans: { title: '周期计划', subtitle: '支出、还款、定投、收入，都在这里提前安排' },
  records: { title: '记录', subtitle: '收入与计划执行，每一笔都有迹可循' },
  settings: { title: '提醒与设置', subtitle: '提醒、备份与使用说明' },
  'asset-detail': { title: '资产详情', subtitle: '这一笔资产的全部信息' },
};

export function Topbar() {
  const { page, today, navigate, reminderItems, openNotifications } = useApp();
  const meta = META[page];
  const subtitle =
    page === 'dashboard' ? `${formatFullDate(today)} · ${greeting()}` : meta.subtitle;
  const count = reminderItems.length;

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <Brand compact />
      </div>

      <div className="topbar-titles">
        <h1>{meta.title}</h1>
        <p>{subtitle}</p>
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
