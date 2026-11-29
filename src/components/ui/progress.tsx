import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface ProgressProps {
  value: number;
  className?: string;
  barClassName?: string;
  ariaLabel?: string;
}

export function Progress({ value, className, barClassName, ariaLabel }: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-[#E8EAF0]/80', className)}
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          'h-full rounded-full bg-gradient-to-r from-[#635BFF] to-[#7C3AED]',
          barClassName
        )}
      />
    </div>
  );
}
