import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock, X } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#DDE3DD]">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="text-sm text-slate-600 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2.5 shrink-0">{action}</div>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white border border-[#DDE3DD] rounded-lg ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#EDF1ED]">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-slate-900 truncate">{title}</h2>}
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function StatusIndicator({ status }: { status: string }) {
  const s = status.toLowerCase();
  let color = 'text-slate-700';
  let Icon = Clock;

  if (
    s.includes('paid') ||
    s.includes('completed') ||
    s.includes('accepted') ||
    s.includes('delivered') ||
    s.includes('active') ||
    s.includes('available') ||
    s.includes('passed') ||
    s.includes('awarded') ||
    s.includes('converted') ||
    s.includes('received') ||
    s.includes('approved')
  ) {
    color = 'text-[#156134]';
    Icon = CheckCircle2;
  } else if (
    s.includes('pending') ||
    s.includes('partial') ||
    s.includes('transit') ||
    s.includes('issued') ||
    s.includes('planned') ||
    s.includes('open') ||
    s.includes('evaluated') ||
    s.includes('posted') ||
    s.includes('confirmed') ||
    s.includes('invoiced')
  ) {
    color = 'text-amber-700';
    Icon = AlertTriangle;
  } else if (
    s.includes('reject') ||
    s.includes('revers') ||
    s.includes('expired') ||
    s.includes('exhausted') ||
    s.includes('inactive')
  ) {
    color = 'text-red-700';
    Icon = XCircle;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

export function PrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#156134] hover:bg-[#104D29] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#CDD6CD] hover:bg-[#F5F7F5] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto">
      <div
        className={`bg-white border border-[#DDE3DD] rounded-lg shadow-xl w-full ${
          wide ? 'max-w-3xl' : 'max-w-xl'
        } my-8`}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EDF1ED]">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-medium text-slate-700">
        {label}
        {required && <span className="text-red-600 ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full px-3 py-2 text-sm bg-white border border-[#CDD6CD] rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#156134]/20 focus:border-[#156134]';

export function TabBar({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-1 p-1 bg-[#EBF0EB] rounded-lg overflow-x-auto">
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-white text-[#156134] shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
            {typeof t.count === 'number' && (
              <span className="ml-1.5 font-mono text-[11px] text-slate-500">({t.count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
