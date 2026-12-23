import { useMemo } from 'react'
import { Info, Shield, Cpu, HardDrive } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { APP_NAME, APP_VERSION } from '@/lib/constants'

export function SettingsPage() {
  const caps = useMemo(() => {
    const mr =
      typeof MediaRecorder !== 'undefined'
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(
            (m) => MediaRecorder.isTypeSupported(m),
          ) || 'tidak didukung'
        : 'tidak didukung'
    return {
      webgpu: typeof navigator !== 'undefined' && 'gpu' in navigator,
      mediaRecorder: mr,
      cores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || '?' : '?',
      memory:
        typeof navigator !== 'undefined' && 'deviceMemory' in navigator
          ? `${(navigator as Navigator & { deviceMemory?: number }).deviceMemory} GB`
          : 'n/a',
    }
  }, [])

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-lg font-semibold text-cs-text">Pengaturan</h2>
        <p className="text-sm text-cs-text-muted mt-0.5">
          Informasi perangkat dan aplikasi
        </p>
      </div>

      <Card padding="lg" className="space-y-3">
        <div className="flex items-center gap-3 mb-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-surface-2 border border-cs-border">
            <Cpu className="h-4 w-4 text-cs-text-muted" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-cs-text">Kapabilitas perangkat</h3>
            <p className="text-xs text-cs-text-muted">Deteksi browser saat ini</p>
          </div>
        </div>
        <ul className="text-xs text-cs-text-muted space-y-1.5 font-mono">
          <li>WebGPU: {caps.webgpu ? 'ya' : 'tidak'}</li>
          <li>MediaRecorder: {caps.mediaRecorder}</li>
          <li>CPU threads: {caps.cores}</li>
          <li>RAM (perkiraan): {caps.memory}</li>
        </ul>
      </Card>

      <Card padding="lg" className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cs-surface-2 border border-cs-border">
            <Shield className="h-4 w-4 text-cs-text-muted" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-cs-text">Privasi</h3>
            <p className="text-xs text-cs-text-muted">
              Semua pemrosesan di perangkat Anda. Video tidak diunggah.
            </p>
          </div>
        </div>
      </Card>

      <Card padding="lg" className="space-y-2">
        <div className="flex items-center gap-3">
          <Info className="h-4 w-4 text-cs-gold" />
          <h3 className="text-sm font-semibold text-cs-text">
            {APP_NAME} · {APP_VERSION}
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs text-cs-text-dim">
          <HardDrive className="h-3.5 w-3.5" />
          File video hanya ada di memori selama sesi; impor ulang setelah memuat ulang halaman.
        </div>
      </Card>
    </div>
  )
}
