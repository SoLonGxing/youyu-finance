import { CircleHelp, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from './Modal';

export function ConfirmDialog() {
  const { confirm, closeConfirm } = useApp();
  if (!confirm) return null;
  const tone = confirm.tone ?? 'danger';

  return (
    <Modal
      title={confirm.title}
      icon={tone === 'danger' ? <Trash2 size={19} /> : <CircleHelp size={19} />}
      size="sm"
      onClose={closeConfirm}
    >
      <div className="confirm-body">
        <p>{confirm.description}</p>
      </div>
      <div className="modal-footer">
        <button type="button" className="btn btn-secondary" onClick={closeConfirm}>
          取消
        </button>
        {confirm.alternativeLabel && confirm.onAlternative ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              const action = confirm.onAlternative;
              closeConfirm();
              action?.();
            }}
          >
            {confirm.alternativeLabel}
          </button>
        ) : null}
        <button
          type="button"
          className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
          onClick={() => {
            const action = confirm.onConfirm;
            closeConfirm();
            action();
          }}
        >
          {confirm.confirmLabel ?? '确认'}
        </button>
      </div>
    </Modal>
  );
}
