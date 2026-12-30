import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const tones = {
  pending:
    'border-transparent bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  active:
    'border-transparent bg-success/12 text-success dark:bg-success/15 dark:text-success',
  info:
    'border-transparent bg-sky-500/12 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  violet:
    'border-transparent bg-violet-500/12 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  suspended:
    'border-transparent bg-muted text-muted-foreground',
  failed:
    'border-transparent bg-destructive/10 text-destructive',
  rejected:
    'border-transparent bg-destructive/10 text-destructive',
  default:
    'border-transparent bg-primary/10 text-primary',
} as const;

const variants = {
  default: 'border-transparent bg-primary/10 text-primary',
  secondary: 'border-transparent bg-muted text-muted-foreground',
  outline: 'border border-border bg-transparent text-foreground',
  destructive: 'border-transparent bg-destructive/10 text-destructive',
} as const;

export type BadgeTone = keyof typeof tones;
export type BadgeVariant = keyof typeof variants;

export function Badge({
  tone = 'default',
  variant,
  className,
  ...props
}: ComponentProps<'span'> & { tone?: BadgeTone; variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase',
        variant ? (variants[variant] ?? variants.default) : (tones[tone] ?? tones.default),
        className,
      )}
      {...props}
    />
  );
}
