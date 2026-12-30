/** Grab a still frame from a video File at timeSec → JPEG Blob */

export async function captureThumbnail(
  file: File,
  timeSec: number,
  width = 720,
  height = 1280,
): Promise<Blob> {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = url

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('Gagal memuat video untuk thumbnail'))
    })
    video.currentTime = Math.min(
      Math.max(0, timeSec),
      Math.max(0, (video.duration || timeSec) - 0.05),
    )
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve()
    })

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas tidak tersedia')

    const vw = video.videoWidth || width
    const vh = video.videoHeight || height
    const scale = Math.max(width / vw, height / vh)
    const dw = vw * scale
    const dh = vh * scale
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(video, (width - dw) / 2, (height - dh) / 2, dw, dh)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Gagal encode thumbnail'))),
        'image/jpeg',
        0.92,
      )
    })
    return blob
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
