import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Upload,
  Scissors,
  Clapperboard,
  Download,
  Settings,
  X,
  Film,
} from 'lucide-react'
import { NAV_ITEMS, APP_NAME, APP_VERSION } from '@/lib/constants'
import { Badge } from '@/components/ui/Badge'

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Upload,
  Scissors,
  Clapperboard,
  Download,
  Settings,
}

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}

      <aside
        className={[
          'fixed top-0 left-0 z-50 h-full w-72 bg-cs-surface border-r border-cs-border',
          'flex flex-col transition-transform duration-300 ease-out',
          'lg:translate-x-0 lg:static lg:z-auto',
          open ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        {/* Brand */}
        <div className="flex items-center justify-between gap-3 px-5 h-16 border-b border-cs-border shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-gold/15 border border-cs-gold/30 shrink-0">
              <Film className="h-5 w-5 text-cs-gold" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-wide text-cs-text truncate">
                {APP_NAME}
              </p>
              <p className="text-[10px] text-cs-text-dim font-mono">{APP_VERSION}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-2 rounded-lg text-cs-text-muted hover:text-cs-text hover:bg-cs-surface-2"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-cs-text-dim">
            Menu
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = iconMap[item.icon] ?? LayoutDashboard
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  [
                    'group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all',
                    item.available
                      ? isActive
                        ? 'bg-cs-gold/10 text-cs-gold border border-cs-gold/25'
                        : 'text-cs-text-muted hover:text-cs-text hover:bg-cs-surface-2 border border-transparent'
                      : 'text-cs-text-dim cursor-not-allowed opacity-60 border border-transparent',
                  ].join(' ')
                }
                onClickCapture={(e) => {
                  if (!item.available) e.preventDefault()
                }}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="flex-1 font-medium truncate">{item.label}</span>
                {!item.available && (
                  <Badge variant="muted" className="text-[9px] px-1.5">
                    F{item.phase}
                  </Badge>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-cs-border shrink-0">
          <div className="rounded-xl bg-cs-bg border border-cs-border p-3">
            <p className="text-xs font-medium text-cs-text">Target Rp0</p>
            <p className="text-[11px] text-cs-text-dim mt-0.5 leading-relaxed">
              Open-source · Local processing · Tanpa API berbayar
            </p>
          </div>
        </div>
      </aside>
    </>
  )
}
