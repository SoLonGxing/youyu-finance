import type { ReactNode } from 'react';

export function SheetSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sheet-section">
      <h3 className="sheet-section-title">{title}</h3>
      <div className="sheet-group">{children}</div>
    </section>
  );
}

export function SheetRow({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className={`sheet-row${error ? ' has-error' : ''}`}>
      <div className="sheet-row-main">
        {htmlFor ? (
          <label className="sheet-row-label" htmlFor={htmlFor}>
            {label}
          </label>
        ) : (
          <span className="sheet-row-label">{label}</span>
        )}
        <div className="sheet-row-control">{children}</div>
      </div>
      {error ? (
        <p className="sheet-row-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="sheet-row-hint">{hint}</p>
      ) : null}
    </div>
  );
}

export function SheetChips({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="sheet-chip-block">
      {label ? <span className="sheet-chip-label">{label}</span> : null}
      <div className="sheet-chip-list">{children}</div>
    </div>
  );
}
