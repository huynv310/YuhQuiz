import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Dialog } from './Dialog';
import { Button } from './Button';
import { Input } from './Input';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  tone?: 'primary' | 'danger';
  requireTypedText?: string;
  loading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Xác nhận',
  cancelText = 'Hủy',
  tone = 'primary',
  requireTypedText,
  loading = false,
}) => {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (!open) setTyped('');
  }, [open]);

  const canConfirm = !requireTypedText || typed.trim().toUpperCase() === requireTypedText.toUpperCase();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      closeDisabled={loading}
      size="sm"
      title={title}
      icon={
        tone === 'danger' ? (
          <AlertTriangle className="w-5 h-5 text-destructive" />
        ) : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelText}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
            disabled={!canConfirm}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-mutedForeground leading-relaxed">
        <div>{description}</div>
        {requireTypedText && (
          <Input
            label={`Nhập "${requireTypedText}" để xác nhận`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requireTypedText}
            autoFocus
          />
        )}
      </div>
    </Dialog>
  );
};
