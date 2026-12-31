import {
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Page } from '../types';
import { useApp } from '../context/AppContext';

const ITEMS: { page: Page; label: string; icon: LucideIcon }[] = [
  { page: 'dashboard', label: '总览', icon: LayoutDashboard },
  { page: 'assets', label: '资产', icon: Wallet },
  { page: 'liabilities', label: '负债', icon: CreditCard },
  { page: 'plans', label: '计划', icon: CalendarClock },
  { page: 'records', label: '记录', icon: ReceiptText },
];

export function MobileNav() {
  const { page, navigate } = useApp();

  return (
    <nav className="mobile-nav" aria-label="底部导航">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          page === item.page ||
          (page === 'asset-detail' && item.page === 'assets') ||
          (page === 'liability-detail' && item.page === 'liabilities');
        return (
          <button
            key={item.page}
            type="button"
            className={`mobile-nav-item ${active ? 'is-active' : ''}`}
            onClick={() => navigate(item.page)}
            aria-current={active ? 'page' : undefined}
          >
            <span className="mobile-nav-icon">
              <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
            </span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
