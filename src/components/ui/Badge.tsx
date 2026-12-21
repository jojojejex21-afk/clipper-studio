import type { ReactNode } from 'react'

type BadgeVariant = 'gold' | 'purple' | 'muted' | 'success' | 'warning'

interface BadgeProps {
  children: ReactNode
  variant?: BadgeVariant
  className?: string
}

const variants: Record<BadgeVariant, string> = {
  gold: 'bg-cs-gold/15 text-cs-gold border-cs-gold/30',
  purple: 'bg-cs-purple/15 text-cs-purple border-cs-purple/30',
  muted: 'bg-cs-surface-2 text-cs-text-muted border-cs-border',
  success: 'bg-cs-success/15 text-cs-success border-cs-success/30',
  warning: 'bg-cs-warning/15 text-cs-warning border-cs-warning/30',
}

export function Badge({ children, variant = 'muted', className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border',
        variants[variant],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  )
}
