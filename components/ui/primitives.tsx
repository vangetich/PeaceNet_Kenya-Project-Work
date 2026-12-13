'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'ochre';
  size?: 'sm' | 'md';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 transition-colors duration-150 rounded-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
        size === 'sm' ? 'px-3 py-2 text-xs min-h-[36px]' : 'px-4 py-2.5 text-sm min-h-[42px]',
        variant === 'primary' &&
          'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]',
        variant === 'ochre' &&
          'bg-[var(--ochre)] text-white hover:opacity-90',
        variant === 'secondary' &&
          'bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)] hover:bg-[var(--surface-muted)]',
        variant === 'ghost' &&
          'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)]',
        className
      )}
      {...props}
    />
  );
}

export function Surface({
  className,
  children,
  as: Component = 'section',
  ...rest
}: React.HTMLAttributes<HTMLElement> & { as?: 'section' | 'div' | 'article' }) {
  return (
    <Component
      className={cn(
        'bg-[var(--surface)] border border-[var(--border)] rounded-lg',
        className
      )}
      {...rest}
    >
      {children}
    </Component>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  id,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between pb-4 border-b border-[var(--border)]">
      <div className="min-w-0">
        <h2
          id={id}
          className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink)]"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-sm text-[var(--ink-muted)] max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function MetricCell({
  label,
  value,
  subtext,
  emphasis = 'default',
}: {
  label: string;
  value: string | number;
  subtext: string;
  emphasis?: 'default' | 'forest' | 'ochre';
}) {
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 flex flex-col justify-between gap-2">
      <span className="text-xs font-medium text-[var(--ink-muted)]">{label}</span>
      <div
        className={cn(
          'text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight',
          emphasis === 'forest' && 'text-[var(--accent)]',
          emphasis === 'ochre' && 'text-[var(--ochre)]',
          emphasis === 'default' && 'text-[var(--ink)]'
        )}
      >
        {value}
      </div>
      <span className="text-xs text-[var(--ink-muted)] leading-snug">{subtext}</span>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center gap-1 p-1 rounded-md bg-[var(--surface-muted)] border border-[var(--border)] overflow-x-auto max-w-full"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[34px]',
              active
                ? 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export class WorkspaceErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="m-6 p-6 rounded-lg bg-[var(--surface)] border border-[var(--border)] max-w-xl"
        >
          <h2 className="text-lg font-semibold text-[var(--ink)]">
            PeaceNet Workspace Recovery
          </h2>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            A network or permission error interrupted this view. Your offline field drafts remain safe on this device.
          </p>
          <p className="mt-2 text-xs font-mono text-[var(--ochre)] break-all">
            {this.state.message}
          </p>
          <Button
            className="mt-4"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Reload Workspace
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
