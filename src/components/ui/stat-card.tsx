import type { LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { AnimatedNumber } from '@/components/ui/motion-primitives';

export type StatCardTone = 'indigo' | 'emerald' | 'amber' | 'cyan' | 'rose';

const TONE_CLASSES: Record<StatCardTone, string> = {
  indigo:
    'bg-gradient-to-br from-[#635BFF] via-[#6D4AFF] to-[#7C3AED] shadow-[0_12px_28px_-10px_rgba(99,91,255,0.55)]',
  emerald:
    'bg-gradient-to-br from-[#22C55E] via-[#16A34A] to-[#10B981] shadow-[0_12px_28px_-10px_rgba(22,163,74,0.5)]',
  amber:
    'bg-gradient-to-br from-[#FB923C] via-[#F97316] to-[#F59E0B] shadow-[0_12px_28px_-10px_rgba(249,115,22,0.5)]',
  cyan:
    'bg-gradient-to-br from-[#06B6D4] via-[#0EA5E9] to-[#3B82F6] shadow-[0_12px_28px_-10px_rgba(14,165,233,0.5)]',
  rose:
    'bg-gradient-to-br from-[#F43F5E] via-[#E11D48] to-[#FB7185] shadow-[0_12px_28px_-10px_rgba(244,63,94,0.45)]',
};

interface StatCardProps {
  label: string;
  value: number;
  suffix?: string;
  pill?: string;
  subtitle?: string;
  tone: StatCardTone;
  icon: LucideIcon;
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  label,
  value,
  suffix = '',
  pill,
  subtitle,
  tone,
  icon: Icon,
  onClick,
  className,
}: StatCardProps) {
  return (
    <motion.div
      whileHover={{ y: -3, scale: 1.01 }}
      whileTap={onClick ? { scale: 0.99 } : undefined}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'relative overflow-hidden rounded-2xl p-4 text-white transition-shadow',
        TONE_CLASSES[tone],
        onClick && 'cursor-pointer',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/15 blur-xl"
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-xs font-medium text-white/85">{label}</p>
          <div className="flex flex-wrap items-center gap-2">
            <AnimatedNumber
              value={value}
              suffix={suffix}
              className="text-2xl font-bold tracking-tight text-white sm:text-[26px]"
            />
            {pill && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                {pill}
              </span>
            )}
          </div>
          {subtitle && <p className="truncate text-[11px] text-white/80">{subtitle}</p>}
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#15162B] shadow-sm">
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
      </div>
    </motion.div>
  );
}
