import {
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  ReceiptText,
  Settings2,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Page } from '../types';
import { useApp } from '../context/AppContext';
import { Brand } from './Logo';

interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
}

const MAIN_NAV: NavItem[] = [
  { page: 'dashboard', label: '总览', icon: LayoutDashboard },
  { page: 'assets', label: '资产', icon: Wallet },
  { page: 'liabilities', label: '负债', icon: CreditCard },
  { page: 'plans', label: '周期计划', icon: CalendarClock },
  { page: 'records', label: '记录', icon: ReceiptText },
];

export function Sidebar() {
  const { page, navigate } = useApp();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <Brand />
      </div>

      <nav className="sidebar-nav" aria-label="主导航">
        <div className="nav-label">工作台</div>
        {MAIN_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            page === item.page ||
            (page === 'asset-detail' && item.page === 'assets') ||
            (page === 'liability-detail' && item.page === 'liabilities');
          return (
            <button
              key={item.page}
              type="button"
              className={`nav-item ${active ? 'is-active' : ''}`}
              onClick={() => navigate(item.page)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={19} strokeWidth={2} />
              <span>{item.label}</span>
              {active ? <span className="nav-active-dot" aria-hidden="true" /> : null}
            </button>
          );
        })}

        <div className="nav-label nav-label-second">偏好</div>
        <button
          type="button"
          className={`nav-item ${page === 'settings' ? 'is-active' : ''}`}
          onClick={() => navigate('settings')}
          aria-current={page === 'settings' ? 'page' : undefined}
        >
          <Settings2 size={19} strokeWidth={2} />
          <span>提醒与设置</span>
          {page === 'settings' ? <span className="nav-active-dot" aria-hidden="true" /> : null}
        </button>
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-note">
          <span className="sidebar-note-icon" aria-hidden="true">
            <ShieldCheck size={17} />
          </span>
          <div>
            <strong>数据只在这台设备</strong>
            <p>无需账号，也不上传云端。记得偶尔导出备份。</p>
            <button type="button" onClick={() => navigate('settings')}>
              去备份数据
            </button>
          </div>
        </div>
        <p className="sidebar-version">有余 · 网页版 v1.2</p>
      </div>
    </aside>
  );
}
