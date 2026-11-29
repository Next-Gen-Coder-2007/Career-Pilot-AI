import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError = false, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'flex h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-[#71717A]/70 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/25 focus-visible:border-[#635BFF] disabled:cursor-not-allowed disabled:bg-[#F8F9FC] disabled:opacity-60',
          hasError ? 'border-[#DC2626] focus-visible:ring-[#DC2626]/20' : 'border-[#E8EAF0]',
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = 'Input';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          'flex min-h-[96px] w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-[#18181B] placeholder:text-[#71717A]/70 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/25 focus-visible:border-[#635BFF] disabled:cursor-not-allowed disabled:bg-[#F8F9FC] disabled:opacity-60',
          hasError ? 'border-[#DC2626] focus-visible:ring-[#DC2626]/20' : 'border-[#E8EAF0]',
          className
        )}
        {...props}
      />
    );
  }
);

Textarea.displayName = 'Textarea';
