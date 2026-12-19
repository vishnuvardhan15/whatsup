import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import css from './Modal.module.css'

export default function Modal({ open, onClose, icon, danger = false, title, children, actions }) {

  // close with the Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose && onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className={css.overlay} onMouseDown={onClose}>
      <div
        className={css.panel}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {icon && (
          <div className={`${css.icon} ${danger ? css.iconDanger : ''}`}>
            {icon}
          </div>
        )}
        {title && <h3 className={css.title}>{title}</h3>}
        {children && <div className={css.body}>{children}</div>}
        {actions && <div className={css.actions}>{actions}</div>}
      </div>
    </div>,
    document.body
  );
}

// Yes / No dialog used for logout and clear chat
export function ConfirmModal({
  open,
  icon,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      icon={icon}
      danger={danger}
      title={title}
      actions={
        <>
          <button type="button" className={css.btnGhost} onClick={onCancel}>
            {cancelText}
          </button>
          <button
            type="button"
            className={danger ? css.btnDanger : css.btnPrimary}
            onClick={onConfirm}
            disabled={busy}
            autoFocus
          >
            {busy ? 'Please wait…' : confirmText}
          </button>
        </>
      }
    >
      {message}
    </Modal>
  );
}

