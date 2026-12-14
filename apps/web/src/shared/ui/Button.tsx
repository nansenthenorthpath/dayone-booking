import { cva, type VariantProps } from 'class-variance-authority';
import { type ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '../lib/cn';

const button = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sm border text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 pointer-coarse:min-h-11',
  {
    variants: {
      variant: {
        primary: 'border-transparent bg-accent text-(--accent-contrast) hover:bg-(--accent-hover)',
        secondary: 'border-(--line-strong) bg-surface text-fg hover:bg-muted',
        ghost: 'border-transparent bg-transparent text-fg-muted hover:bg-muted hover:text-fg',
        danger: 'border-transparent bg-danger text-(--surface) hover:opacity-90',
        'danger-quiet': 'border-(--danger-line) bg-transparent text-danger hover:bg-danger-soft',
        icon: 'size-8 border-transparent bg-transparent p-0 text-fg-muted hover:bg-muted hover:text-fg',
      },
      size: { md: 'h-8 px-3', sm: 'h-7 px-2.5 text-xs', lg: 'h-9 px-4' },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof button>['variant']>;

interface Props extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button({ variant, size, className, type = 'button', ...rest }, ref) {
  return <button ref={ref} type={type} className={cn(button({ variant, size }), className)} {...rest} />;
});

export const linkButton = button;
