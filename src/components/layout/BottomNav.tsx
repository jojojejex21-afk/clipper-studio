import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Upload,
  Scissors,
  Clapperboard,
  Settings,
} from 'lucide-react'
import { NAV_ITEMS } from '@/lib/constants'

const mobileNavIds = ['dashboard', 'import', 'auto-clip', 'editor', 'settings']

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Upload,
  Scissors,
  Clapperboard,
  Settings,
}

export function BottomNav() {
  const items = NAV_ITEMS.filter((n) => mobileNavIds.includes(n.id))

  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-cs-border bg-cs-surface/95 backdrop-blur-md safe-bottom lg:hidden">
      <div className="flex items-stretch justify-around h-14">
        {items.map((item) => {
          const Icon = iconMap[item.icon] ?? LayoutDashboard
          return (
            <NavLink
              key={item.id}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                [
                  'flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                  item.available
                    ? isActive
                      ? 'text-cs-gold'
                      : 'text-cs-text-dim hover:text-cs-text-muted'
                    : 'text-cs-text-dim/50 pointer-events-none',
                ].join(' ')
              }
              onClickCapture={(e) => {
                if (!item.available) e.preventDefault()
              }}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
