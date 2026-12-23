import { Menu } from 'lucide-react'
import { APP_NAME } from '@/lib/constants'

interface HeaderProps {
  onMenuClick: () => void
  title?: string
}

export function Header({ onMenuClick, title }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-cs-border bg-cs-bg/90 backdrop-blur-md safe-top">
      <div className="flex h-full items-center gap-3 px-3 sm:px-5">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden p-2 -ml-1 rounded-xl text-cs-text-muted hover:text-cs-text hover:bg-cs-surface-2"
          aria-label="Buka menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex-1 min-w-0">
          <h1 className="text-sm sm:text-base font-semibold text-cs-text truncate">
            {title ?? APP_NAME}
          </h1>
        </div>
      </div>
    </header>
  )
}
