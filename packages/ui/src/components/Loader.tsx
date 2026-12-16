import { Loader2 } from 'lucide-react';
import { cn } from '@restropilot/utils';

export interface LoaderProps {
  label?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<LoaderProps['size']>, string> = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
};

export function Loader({ label = 'Loading...', className, size = 'md' }: LoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2 text-sm text-muted-foreground', className)}
    >
      <Loader2 className={cn('animate-spin text-primary', SIZE_CLASSES[size])} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
