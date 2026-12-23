import { useNavigate } from 'react-router-dom'
import {
  Upload,
  Link2,
  Sparkles,
  Captions,
  Layers,
  Share2,
  ClipboardList,
} from 'lucide-react'
import { FEATURE_CARDS } from '@/lib/constants'
import { Card } from '@/components/ui/Card'

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Upload,
  Link2,
  Sparkles,
  Captions,
  Layers,
  Share2,
  ClipboardList,
}

export function FeatureGrid() {
  const navigate = useNavigate()

  return (
    <section>
      <div className="flex items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-cs-text">
            Fitur Utama
          </h2>
          <p className="text-xs sm:text-sm text-cs-text-muted mt-0.5">
            Ketuk fitur untuk membuka
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {FEATURE_CARDS.map((feat) => {
          const Icon = iconMap[feat.icon] ?? Sparkles
          return (
            <Card
              key={feat.id}
              hover
              padding="md"
              onClick={() => navigate(feat.path)}
              className="relative overflow-hidden"
            >
              <div className="flex items-start gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-cs-gold/15 border-cs-gold/30 text-cs-gold"
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-cs-text">
                      {feat.title}
                    </h3>
                  </div>
                  <p className="text-xs text-cs-text-muted mt-1 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
