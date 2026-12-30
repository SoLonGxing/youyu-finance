import { useEffect, useRef, useState } from 'react';
import { Banknote, CalendarClock, ChevronDown, CreditCard, Plus, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ModalState } from '../types';
import { useApp } from '../context/AppContext';

interface QuickItem {
  label: string;
  hint: string;
  icon: LucideIcon;
  color: string;
  soft: string;
  modal: NonNullable<ModalState>;
}

const ITEMS: QuickItem[] = [
  {
    label: '记一笔收入',
    hint: '工资、分红、租金…',
    icon: Banknote,
    color: '#1F6B54',
    soft: '#E6F0EB',
    modal: { type: 'income' },
  },
  {
    label: '添加资产',
    hint: '银行卡、理财、房产…',
    icon: Wallet,
    color: '#3F6FA8',
    soft: '#EAF1F9',
    modal: { type: 'asset' },
  },
  {
    label: '添加负债',
    hint: '房贷、信用卡、借款…',
    icon: CreditCard,
    color: '#B5684A',
    soft: '#F8ECE6',
    modal: { type: 'liability' },
  },
  {
    label: '添加周期计划',
    hint: '支出、还款、定投、收入',
    icon: CalendarClock,
    color: '#7658A8',
    soft: '#F0EBF8',
    modal: { type: 'plan' },
  },
];

export function QuickAddMenu() {
  const { openModal } = useApp();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="quick-add" ref={wrapRef}>
      <button
        type="button"
        className="btn btn-primary quick-add-btn"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Plus size={17} strokeWidth={2.5} />
        <span>添加</span>
        <ChevronDown size={15} className={`quick-add-caret ${open ? 'is-open' : ''}`} />
      </button>

      {open ? (
        <div className="quick-add-menu" role="menu">
          <div className="quick-add-menu-label">快速添加</div>
          {ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className="quick-add-item"
                onClick={() => {
                  setOpen(false);
                  openModal(item.modal);
                }}
              >
                <span className="quick-add-icon" style={{ background: item.soft, color: item.color }}>
                  <Icon size={17} strokeWidth={2.1} />
                </span>
                <span className="quick-add-text">
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
