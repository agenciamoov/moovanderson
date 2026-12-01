'use client';

import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AlertBoxProps {
  title: string;
  content: string | React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  type?: 'alert' | 'info' | 'success';
}

const typeStyles = {
  alert: 'dashboard-alert bg-gradient-to-r from-red-100 via-red-50 to-rose-100 border-red-300 text-red-900',
  info: 'dashboard-neutral-alert bg-secondary border-border text-foreground',
  success: 'bg-petrol-soft border-petrol-line text-petrol',
};

const iconStyles = {
  alert: 'text-red-600',
  info: 'text-foreground',
  success: 'text-petrol',
};

export function AlertBox({
  title,
  content,
  actionLabel,
  onAction,
  type = 'alert',
}: AlertBoxProps) {
  return (
    <div className={`rounded-lg border p-4 ${typeStyles[type]}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3">
          <AlertCircle size={20} className={`flex-shrink-0 ${iconStyles[type]}`} />
          <div>
            <p className="text-sm font-semibold">{title}</p>
            <div className="mt-1 text-sm opacity-90">{content}</div>
          </div>
        </div>
        {actionLabel && (
          <Button size="sm" variant="outline" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
