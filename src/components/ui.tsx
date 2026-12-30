import type { CSSProperties, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { ReminderLevel } from '../types';
import { useApp } from '../context/AppContext';
import { dueRelativeLabel } from '../lib/date';
import { formatMoney } from '../lib/money';

export type ToneStyle = CSSProperties & {
  '--tone'?: string;
  '--tone-soft'?: string;
};

/** 金额展示：开启隐私模式时统一显示为 •••••• */
export function Amount({
  value,
  decimals = 2,
  sign = false,
  className = '',
}: {
  value: number;
  decimals?: number;
  sign?: boolean;
  className?: string;
}) {
  const { data } = useApp();
  if (data.settings.privacyMode) {
    return (
      <span className={`amount ${className}`} aria-label="金额已隐藏">
        ¥••••••
      </span>
    );
  }
  const prefix = sign && value > 0 ? '+' : '';
  return <span className={`amount ${className}`}>{prefix + formatMoney(value, decimals)}</span>;
}

export function IconTile({
  icon: Icon,
  color,
  soft,
  size = 'md',
}: {
  icon: LucideIcon;
  color: string;
  soft: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 23 : 19;
  return (
    <span className={`icon-tile icon-tile-${size}`} style={{ background: soft, color }} aria-hidden="true">
      <Icon size={iconSize} strokeWidth={2.1} />
    </span>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-thumb" />
    </button>
  );
}

export function DueChip({ level, daysLeft, text }: { level: ReminderLevel; daysLeft: number; text?: string }) {
  return <span className={`due-chip due-${level}`}>{text ?? dueRelativeLabel(daysLeft)}</span>;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`empty-state ${compact ? 'is-compact' : ''}`}>
      <div className="empty-icon" aria-hidden="true">
        <Icon size={compact ? 24 : 30} strokeWidth={1.8} />
      </div>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  );
}

export function Spacer() {
  return <span style={{ flex: 1 }} />;
}
