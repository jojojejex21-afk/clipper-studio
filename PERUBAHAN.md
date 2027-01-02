# Perubahan
Tidak ada file yang dihapus.

Baru: src/services/whisper.worker.ts, kineticStyle.ts, autoPhotos.ts, src/components/studio/KineticPanel.tsx
Diubah: whisper.ts, vite.config.ts, projectStore.ts, persist.ts, exportVideo.ts, ExportPage.tsx

Jalankan: npm install && npm run build && npm run preview

## Daftar uji
1. Buat subtitle di Editor: tombol lain tetap bisa dipencet.
2. Export, lalu refresh: hasil masih ada di halaman Export.
3. Export > centang Gaya Kinetik > tambah foto > Export.
4. Foto otomatis: perlu API key Pexels (tersimpan di browser perangkat itu saja).

## Tambahan
- Template video (Promosi, Podcast, Jualan) di halaman Export.
- Label tombol YouTube diperjelas: hanya menyimpan referensi.
- Satu Tombol di Dashboard: upload, cari momen, subtitle, template, export (maks. 3 klip).
  Catatan: halaman harus tetap terbuka selama proses.
- Template Glow Tech: pembuka teks kinetik, before/after, subtitle cyan, zoom, foto, penutup + link.

## Perapian tampilan
Dihapus: HeroBanner, FeatureGrid, tab & input link YouTube (hanya referensi), checklist uji,
info perangkat, label versi/fase, log FFmpeg, teks teknis. Menu memakai nama sederhana.
