'use client';
import Modal from './Modal';
import Button from './Button';

interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  variant?: 'danger' | 'primary';
}

export default function ConfirmModal({ open, onClose, onConfirm, title, message, confirmLabel = 'ยืนยัน', confirmDisabled, variant = 'danger' }: ConfirmModalProps) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-slate-600 mb-6">{message}</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="md" onClick={onClose} disabled={confirmDisabled}>ยกเลิก</Button>
        <Button variant={variant} size="md" disabled={confirmDisabled} onClick={() => { if (!confirmDisabled) { onConfirm(); onClose(); } }}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}
