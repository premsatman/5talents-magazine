/**
 * Reader-facing date formatting.
 *
 * Dates render in IST, not UTC. 5Talents is edited from Hyderabad for readers
 * who are mostly in India, and publishedAt is stored as UTC - so a piece that
 * goes out between midnight and 05:30 IST is a UTC day behind, and used to
 * display with yesterday's date on it. src/lib/weekly.ts was already on
 * Asia/Kolkata; this brings the article and month formatters into line with it.
 *
 * WatchIt.tsx deliberately stays on UTC: its release dates are date-only
 * strings written as `T00:00:00Z`, and converting those to IST would shift
 * every one of them back a day.
 */
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
})

const monthFormatter = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
})

export function formatDate(value?: string | null): string {
  if (!value) return ''
  return dateFormatter.format(new Date(value))
}

export function formatMonth(value?: string | null): string {
  if (!value) return ''
  return monthFormatter.format(new Date(value))
}

export function joinNames(
  people?: readonly ({ name?: string | null } | null)[] | null,
): string {
  const names = (people ?? []).map((p) => p?.name).filter(Boolean) as string[]
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * A meta description cut to fit a search result. Google shows roughly 155-160
 * characters and Bing flags anything much shorter than ~110 as too thin, so
 * templates aim for 120-160 and this trims at a word boundary if they run over.
 */
export function metaDescription(text: string, max = 158): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\u2014-]+$/, '')}\u2026`
}
