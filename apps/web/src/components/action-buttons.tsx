import type { ComponentProps } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ButtonProps = ComponentProps<typeof Button>;

interface RefreshButtonProps extends Omit<ButtonProps, 'children'> {
  refreshing?: boolean;
  label?: string;
}

/** Standard outlined Refresh button with optional spinning icon state. */
export function RefreshButton({
  refreshing = false,
  label = 'Refresh',
  className,
  disabled,
  ...props
}: RefreshButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled || refreshing}
      className={cn('h-8 sm:h-9 cursor-pointer gap-1.5 text-xs sm:text-sm', className)}
      {...props}
    >
      <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} />
      {label}
    </Button>
  );
}

interface ResetButtonProps extends Omit<ButtonProps, 'children'> {
  label?: string;
}

/** Standard outlined Reset button for clearing or resetting filters. */
export function ResetButton({
  label = 'Reset',
  className,
  ...props
}: ResetButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn('h-8 sm:h-9 cursor-pointer gap-1.5 text-xs sm:text-sm', className)}
      {...props}
    >
      <RotateCcw className="size-3.5" />
      {label}
    </Button>
  );
}

export type TableActionTone = 'default' | 'destructive' | 'success';

const TABLE_ACTION_TONE_CLASSES: Record<TableActionTone, string> = {
  default: '',
  destructive: 'text-destructive hover:bg-destructive/10 hover:text-destructive',
  success: 'text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600 dark:text-emerald-400',
};

interface TableActionButtonProps extends Omit<ButtonProps, 'size' | 'variant'> {
  label: string;
  tone?: TableActionTone;
}

/** Standard icon-only table row action button with consistent size, outline, and tooltip. */
export function TableActionButton({
  label,
  tone = 'default',
  className,
  asChild,
  ...props
}: TableActionButtonProps) {
  return (
    <Button
      type={asChild ? undefined : 'button'}
      variant="outline"
      size="icon-sm"
      asChild={asChild}
      title={label}
      aria-label={label}
      className={cn('cursor-pointer', TABLE_ACTION_TONE_CLASSES[tone], className)}
      {...props}
    />
  );
}

interface BackButtonProps {
  to: string;
  label?: string;
  className?: string;
}

/** Standard Back button: returns to previous in-app route if available, or falls back to `to`. */
export function BackButton({ to, label = 'Back', className }: BackButtonProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) {
      navigate(-1);
    } else {
      navigate(to);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleClick}
      className={cn(
        '-ml-2 h-8 cursor-pointer gap-1.5 text-xs text-muted-foreground hover:text-foreground',
        className,
      )}
    >
      <ArrowLeft className="size-3.5" />
      {label}
    </Button>
  );
}
