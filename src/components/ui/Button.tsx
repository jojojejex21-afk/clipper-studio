import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
type Size = 'sm' | 'md' | 'lg' | 'icon'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  children: ReactNode
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  fullWidth?: boolean
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-cs-gold text-cs-bg hover:bg-cs-gold-dim font-semibold shadow-sm glow-gold disabled:opacity-50',
  secondary:
    'bg-cs-surface-2 text-cs-text border border-cs-border hover:border-cs-border-hover hover:bg-cs-surface',
  ghost:
    'bg-transparent text-cs-text-muted hover:text-cs-text hover:bg-cs-surface-2',
  danger:
    'bg-cs-danger/15 text-cs-danger border border-cs-danger/30 hover:bg-cs-danger/25',
  outline:
    'bg-transparent border border-cs-gold/40 text-cs-gold hover:bg-cs-gold/10 hover:border-cs-gold',
}

const sizeClasses: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-6 text-base gap-2.5 rounded-xl',
  icon: 'h-10 w-10 rounded-xl flex items-center justify-center',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  children,
  leftIcon,
  rightIcon,
  fullWidth,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={[
        'inline-flex items-center justify-center font-medium transition-all duration-200',
        'active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...props}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </button>
  )
}
