import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'error';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeStyles: Record<BadgeVariant, string> = {
  default: 'border-[#E8EAF0] bg-[#F8F9FC] text-[#71717A]',
  primary: 'border-[#635BFF]/20 bg-[#635BFF]/10 text-[#635BFF]',
  success: 'border-[#16A34A]/20 bg-[#16A34A]/10 text-[#16A34A]',
  warning: 'border-[#EA580C]/20 bg-[#EA580C]/10 text-[#EA580C]',
  error: 'border-[#DC2626]/20 bg-[#DC2626]/10 text-[#DC2626]',
};

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-4',
        badgeStyles[variant],
        className
      )}
      {...props}
    />
  );
}
