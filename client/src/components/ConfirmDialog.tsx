import { Modal } from './Modal';
import './DecisionDialog.css';

interface ConfirmDialogProps {
    title: string;
    text: string;
    confirmLabel: string;
    busy: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

export const ConfirmDialog = ({ title, text, confirmLabel, busy, onConfirm, onClose }: ConfirmDialogProps) => (
    <Modal isOpen onClose={onClose} title={title}>
        <p className="dialog-text">{text}</p>
        <div className="dialog-actions">
            <button type="button" className="btn btn--secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn--danger" onClick={onConfirm} disabled={busy}>
                {confirmLabel}
            </button>
        </div>
    </Modal>
);
