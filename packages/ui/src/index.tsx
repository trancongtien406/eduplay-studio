import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function Button({
  variant = 'primary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const styles = {
    primary: 'bg-[var(--ink)] text-[var(--paper)] hover:bg-[#2a3544]',
    ghost: 'bg-transparent text-[var(--ink)] border border-[var(--line)]',
    danger: 'bg-[var(--vermilion)] text-white',
  }[variant];
  return (
    <button
      {...props}
      className={cx(
        'inline-flex min-h-11 items-center justify-center rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50',
        styles,
        className,
      )}
    />
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-3xl border border-[var(--line)] bg-white/80 p-5', className)}>{children}</section>;
}
