import { Menu, Bell, HelpCircle } from 'lucide-react'
import { APP_NAME } from '@/lib/constants'
import { Button } from '@/components/ui/Button'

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

        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Bantuan"
            className="hidden sm:inline-flex"
            onClick={() => {
              // Placeholder: akan dihubungkan ke dokumentasi di fase berikutnya
              window.alert(
                'CLIPPER STUDIO\n\nFase 1 aktif: Dashboard & Navigasi.\nFitur AI, upload, dan editor akan dibuka bertahap sesuai roadmap.',
              )
            }}
          >
            <HelpCircle className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Notifikasi"
            onClick={() => {
              window.alert('Belum ada notifikasi.')
            }}
          >
            <Bell className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  )
}
