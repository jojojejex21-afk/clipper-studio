/** One-tap full-video looks: subtitle preset + hook preset + CTA + kinetic motion. */
export const VIDEO_TEMPLATES = [
  { id: 'glow', label: 'Glow Tech', subtitle: 'clean-id', hook: null, highlight: '#5fd4ff', cta: 'Mau video seperti ini?', intro: 'Masih ngedit berjam-jam?', link: 'Link di bio', beforeAfter: true },
  { id: 'promo', label: 'Promosi', subtitle: 'clean-id', hook: 'neon-hook', highlight: '#5fd4ff', cta: 'Cek link di bio', intro: '', link: '', beforeAfter: false },
  { id: 'podcast', label: 'Podcast', subtitle: 'podcast', hook: 'question', highlight: undefined, cta: 'Follow untuk lanjutannya', intro: '', link: '', beforeAfter: false },
  { id: 'jualan', label: 'Jualan', subtitle: 'hormozi', hook: 'yellow', highlight: undefined, cta: 'Order sekarang, link di bio', intro: '', link: '', beforeAfter: false },
] as const

export type VideoTemplate = (typeof VIDEO_TEMPLATES)[number]
