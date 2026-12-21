import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { BottomNav } from './BottomNav'
import { NAV_ITEMS } from '@/lib/constants'

export function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()

  const current = NAV_ITEMS.find((n) =>
    n.path === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(n.path),
  )

  return (
    <div className="flex h-full min-h-dvh bg-cs-bg">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex flex-1 flex-col min-w-0">
        <Header
          onMenuClick={() => setSidebarOpen(true)}
          title={current?.label}
        />

        <main className="flex-1 overflow-y-auto pb-20 lg:pb-6">
          <div className="page-enter mx-auto max-w-6xl px-3 sm:px-5 py-4 sm:py-6">
            <Outlet />
          </div>
        </main>

        <BottomNav />
      </div>
    </div>
  )
}
