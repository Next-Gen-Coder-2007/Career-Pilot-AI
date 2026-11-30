import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#635BFF] to-[#7C3AED] text-white hover:from-[#5145E5] hover:to-[#6D28D9] active:from-[#4338CA] active:to-[#5B21B6] shadow-[0_2px_10px_-2px_rgba(99,91,255,0.45)] hover:shadow-[0_6px_18px_-4px_rgba(99,91,255,0.55)]',
  secondary:
    'bg-white text-[#15162B] border border-[#E6E8F2] hover:bg-[#F1EEFF]/50 hover:border-[#635BFF]/30 active:bg-[#F1EEFF]',
  ghost: 'bg-transparent text-[#646881] hover:text-[#15162B] hover:bg-[#F1EEFF]/60',
  destructive: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] shadow-[0_2px_8px_-2px_rgba(220,38,38,0.4)]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9 px-4 text-sm',
  lg: 'h-10 px-5 text-sm',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/30 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50',
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
