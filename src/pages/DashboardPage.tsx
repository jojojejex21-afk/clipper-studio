import { OneTapPanel } from '@/components/dashboard/OneTapPanel'

export function DashboardPage() {
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-cs-text">Buat klip dari videomu</h2>
        <p className="text-sm text-cs-text-muted mt-1">Pilih gaya, pilih video, tunggu, lalu unduh.</p>
      </div>
      <OneTapPanel />
    </div>
  )
}
