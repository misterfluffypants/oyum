import { useEffect } from 'react';
import './ConfirmModal.scss';

export default function ConfirmModal({
    open,
    title,
    message,
    confirmLabel  = 'Confirm',
    confirmDanger = false,
    onConfirm,
    onCancel,
}) {
    useEffect(() => {
        if (!open) return;
        const handler = (e) => { if (e.key === 'Escape') onCancel?.(); };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [open, onCancel]);

    if (!open) return null;

    return (
        <div className="confirm-modal-backdrop" onClick={onCancel}>
            <div className="confirm-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                <h3 className="confirm-modal__title">{title}</h3>
                {message && <p className="confirm-modal__message">{message}</p>}
                <div className="confirm-modal__actions">
                    <button
                        type="button"
                        className="confirm-modal__btn confirm-modal__btn--cancel"
                        onClick={onCancel}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className={`confirm-modal__btn ${confirmDanger ? 'confirm-modal__btn--danger' : 'confirm-modal__btn--confirm'}`}
                        onClick={onConfirm}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
