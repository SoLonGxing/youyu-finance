import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function Modal({
  title,
  subtitle,
  icon,
  size = 'md',
  variant = 'default',
  formId,
  submitLabel = '保存',
  cancelLabel = '取消',
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'sheet';
  formId?: string;
  submitLabel?: string;
  cancelLabel?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);

    // iPhone 底部抽屉：iOS 弹出键盘时不会改变布局视口高度，底部弹窗会被键盘遮住。
    // 用 visualViewport 让遮罩层跟随可见区域，并把可用高度传给弹窗作为 max-height 上限。
    const overlay = overlayRef.current;
    const viewport = window.visualViewport;
    const syncViewport = () => {
      if (!overlay || !viewport) return;
      if (window.innerWidth > 560) {
        overlay.style.top = '';
        overlay.style.left = '';
        overlay.style.width = '';
        overlay.style.height = '';
        overlay.style.right = '';
        overlay.style.bottom = '';
        overlay.style.removeProperty('--vv-height');
        return;
      }
      overlay.style.top = `${viewport.offsetTop}px`;
      overlay.style.left = `${viewport.offsetLeft}px`;
      overlay.style.width = `${viewport.width}px`;
      overlay.style.height = `${viewport.height}px`;
      overlay.style.right = 'auto';
      overlay.style.bottom = 'auto';
      overlay.style.setProperty('--vv-height', `${viewport.height}px`);
    };
    syncViewport();
    viewport?.addEventListener('resize', syncViewport);
    viewport?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
      viewport?.removeEventListener('resize', syncViewport);
      viewport?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={overlayRef}
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`modal-panel modal-${size}${variant === 'sheet' ? ' modal-sheet-panel' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {variant === 'sheet' ? (
          <header className="sheet-nav">
            <button type="button" className="sheet-nav-btn" onClick={onClose}>
              {cancelLabel}
            </button>
            <h2 className="sheet-nav-title modal-title">{title}</h2>
            <button type="submit" form={formId} className="sheet-nav-btn sheet-nav-save">
              {submitLabel}
            </button>
          </header>
        ) : (
          <header className="modal-head">
            {icon ? <span className="modal-head-icon">{icon}</span> : null}
            <div className="modal-head-text">
              <h2 className="modal-title">{title}</h2>
              {subtitle ? <p className="modal-subtitle">{subtitle}</p> : null}
            </div>
            <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="关闭">
              <X size={18} />
            </button>
          </header>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
