import { Check, Circle } from 'lucide-react'
import { PHASE_LABELS, CURRENT_PHASE } from '@/lib/constants'
import { Card } from '@/components/ui/Card'

const TOTAL_PHASES = 8

export function RoadmapProgress() {
  return (
    <section>
      <div className="mb-4">
        <h2 className="text-base sm:text-lg font-semibold text-cs-text">
          Roadmap Pembangunan
        </h2>
        <p className="text-xs sm:text-sm text-cs-text-muted mt-0.5">
          Progres: Fase {CURRENT_PHASE} dari {TOTAL_PHASES}
        </p>
      </div>

      <Card padding="md">
        <div className="mb-5">
          <div className="h-2 rounded-full bg-cs-bg overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cs-gold to-cs-purple transition-all duration-500"
              style={{ width: `${(CURRENT_PHASE / TOTAL_PHASES) * 100}%` }}
            />
          </div>
          <p className="text-[11px] text-cs-text-dim mt-1.5 text-right font-mono">
            {Math.round((CURRENT_PHASE / TOTAL_PHASES) * 100)}%
          </p>
        </div>

        <ul className="space-y-2.5">
          {Array.from({ length: TOTAL_PHASES }, (_, i) => {
            const phase = i + 1
            const done = phase < CURRENT_PHASE
            const current = phase === CURRENT_PHASE
            return (
              <li
                key={phase}
                className={[
                  'flex items-start gap-3 text-sm',
                  current
                    ? 'text-cs-gold'
                    : done
                      ? 'text-cs-text-muted'
                      : 'text-cs-text-dim',
                ].join(' ')}
              >
                <span className="mt-0.5 shrink-0">
                  {done ? (
                    <Check className="h-4 w-4 text-cs-success" />
                  ) : current ? (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-cs-gold">
                      <span className="h-1.5 w-1.5 rounded-full bg-cs-gold" />
                    </span>
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </span>
                <span className={current ? 'font-medium' : ''}>
                  {PHASE_LABELS[phase]}
                </span>
              </li>
            )
          })}
        </ul>
      </Card>
    </section>
  )
}
