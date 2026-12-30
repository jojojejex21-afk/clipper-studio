# Optimasi video panjang (30–60 menit)

Clipper Studio **tidak** memotong 1 jam penuh di memori.

## Strategi cepat
1. Sebar **8–24 jendela audio pendek** di sepanjang video
2. Total audio yang didekode ≈ 90–240 detik (bukan 3600 detik)
3. FFmpeg **satu kali mount** + seek `-ss` per jendela
4. Sample rate 4 kHz (cukup untuk deteksi energi)
5. Scene analysis OFF untuk video panjang
6. Hingga **12–16 kandidat klip** tersebar
7. Tombol **Potong semua kandidat**

## Saran pakai
- Video 30–60 mnt → mode **Cepat** atau **Seimbang**, adegan **mati**
- Skor viral = **rekomendasi heuristik**, bukan jaminan FYP/algoritma TikTok
