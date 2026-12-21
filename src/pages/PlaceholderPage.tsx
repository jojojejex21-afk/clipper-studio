import { useLocation } from 'react-router-dom'
import { Construction, ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { NAV_ITEMS } from '@/lib/constants'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

export function PlaceholderPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const item = NAV_ITEMS.find((n) => n.path === location.pathname)

  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <Card padding="lg" className="max-w-md w-full text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cs-surface-2 border border-cs-border mb-4">
          <Construction className="h-7 w-7 text-cs-gold" />
        </div>
        <h2 className="text-lg font-semibold text-cs-text">
          {item?.label ?? 'Fitur'}
        </h2>
        <p className="text-sm text-cs-text-muted mt-2 leading-relaxed">
          {item?.description ?? 'Fitur ini sedang dalam pengembangan.'}
        </p>
        {item && (
          <div className="mt-3 flex justify-center">
            <Badge variant="warning">Fase {item.phase} — Belum tersedia</Badge>
          </div>
        )}
        <p className="text-xs text-cs-text-dim mt-4">
          Kami membangun secara bertahap. Fitur ini akan dibuka setelah fase
          sebelumnya selesai diuji.
        </p>
        <div className="mt-5">
          <Button
            variant="secondary"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate('/')}
          >
            Kembali ke Dashboard
          </Button>
        </div>
      </Card>
    </div>
  )
}
