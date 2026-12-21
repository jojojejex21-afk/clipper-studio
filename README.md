# CLIPPER STUDIO

AI Auto Clipper + Professional Video Editor · **Target Rp0** · Client-side only

## Fase 1–8 selesai

| Fase | Fitur |
|------|--------|
| 1 | Dashboard & navigasi dark mode |
| 2 | Upload + FFmpeg.wasm probe/trim |
| 3 | YouTube oEmbed + embed (tanpa unduh ilegal) |
| 4 | Auto Clipper (energi audio + scene) |
| 5 | Whisper tiny subtitle + overlay |
| 6 | Timeline multi-track, split/trim/undo, FX |
| 7 | Export 9:16 (Canvas + MediaRecorder → WebM) |
| 8 | Checklist uji, sinkron FX→export, polish |

## Jalankan

```bash
npm install
npm run dev
```

## Checklist uji

Buka **Pengaturan** → centang item di HP Android dan PC.

## Catatan penting

- File video **tidak** bertahan setelah refresh (hanya memori sesi)
- Whisper model diunduh sekali lalu di-cache browser
- Export = WebM; konversi MP4 bisa di perangkat jika diperlukan
- Tidak ada server backend / API berbayar
