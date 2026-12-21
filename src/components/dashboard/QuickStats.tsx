import { FolderOpen, Link2, Cpu, HardDrive } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { useProjects } from '@/hooks/useProjects'

export function QuickStats() {
  const { count, youtubeCount, uploadCount } = useProjects()

  const stats = [
    {
      label: 'Proyek',
      value: String(count),
      sub:
        count === 0
          ? 'Import video atau link'
          : `${uploadCount} upload · ${youtubeCount} YT`,
      icon: FolderOpen,
    },
    {
      label: 'YouTube',
      value: String(youtubeCount),
      sub: 'Referensi oEmbed',
      icon: Link2,
    },
    {
      label: 'Engine',
      value: 'FFmpeg',
      sub: 'Wasm · lokal',
      icon: Cpu,
    },
    {
      label: 'Penyimpanan',
      value: 'Lokal',
      sub: 'Tidak di-upload',
      icon: HardDrive,
    },
  ]

  return (
    <section>
      <div className="mb-4">
        <h2 className="text-base sm:text-lg font-semibold text-cs-text">
          Ringkasan
        </h2>
        <p className="text-xs sm:text-sm text-cs-text-muted mt-0.5">
          Data tersimpan di perangkat Anda
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <Card key={s.label} padding="md">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] text-cs-text-dim font-medium uppercase tracking-wide">
                  {s.label}
                </p>
                <p className="text-xl sm:text-2xl font-bold text-cs-text mt-1 tabular-nums">
                  {s.value}
                </p>
                <p className="text-[11px] text-cs-text-muted mt-0.5">{s.sub}</p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cs-surface-2 border border-cs-border text-cs-text-dim">
                <s.icon className="h-4 w-4" />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  )
}
