import { Film, ArrowRight, Zap } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { APP_TAGLINE } from '@/lib/constants'

interface HeroBannerProps {
  onStart?: () => void
}

export function HeroBanner({ onStart }: HeroBannerProps) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-cs-border bg-gradient-to-br from-cs-surface via-cs-surface to-cs-surface-2 p-5 sm:p-7">
      {/* Decorative glow */}
      <div
        className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-cs-gold/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-cs-purple/10 blur-3xl"
        aria-hidden
      />

      <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-cs-gold/15 border border-cs-gold/30 glow-gold">
          <Film className="h-7 w-7 text-cs-gold" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-cs-gold bg-cs-gold/10 border border-cs-gold/25 px-2 py-0.5 rounded-md">
              <Zap className="h-3 w-3" />
              Fase 8 Aktif
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-cs-text tracking-tight">
            Selamat datang di CLIPPER STUDIO
          </h2>
          <p className="text-sm text-cs-text-muted mt-1.5 max-w-xl leading-relaxed">
            {APP_TAGLINE}. Platform gratis berbasis open-source untuk membuat
            klip viral TikTok, Reels, dan Shorts — langsung di perangkat Anda.
          </p>
        </div>

        <div className="shrink-0">
          <Button
            variant="primary"
            size="lg"
            rightIcon={<ArrowRight className="h-4 w-4" />}
            onClick={onStart}
          >
            Mulai Eksplorasi
          </Button>
        </div>
      </div>
    </section>
  )
}
