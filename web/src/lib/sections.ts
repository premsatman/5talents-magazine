/**
 * The section allowlist.
 *
 * Blueprint s7: constrain /[section] with an explicit slug allowlist plus
 * generateStaticParams. Left open, any typo'd URL falls into the section route
 * and generates soft-404s at scale - bad for a site whose whole SEO thesis is
 * indexation.
 *
 * A section added in Sanity but not listed here will 404. That is deliberate:
 * adding a section is a deploy-level decision, not a CMS-level one, because a
 * new top-level slug can silently shadow a static page of the same name.
 */
export const SECTION_SLUGS = [
  'faith',
  'culture',
  'technology',
  'work-money',
  'wellbeing',
  'campus',
  'heritage',
  // The daily short-post stream. See readme/CURRENT-SECTION-SPEC.md.
  'current',
  // Film, series and streaming. See readme/SCREEN-SECTION-PLAN.md.
  'screen',
] as const

export type SectionSlug = (typeof SECTION_SLUGS)[number]

/**
 * Slugs already claimed by static routes. A section may never use one of these,
 * because Next resolves the static segment first and the section silently
 * disappears.
 */
export const RESERVED_SLUGS = new Set([
  'about',
  'advertise',
  'archive',
  'authors',
  'api',
  'contact',
  'corrections',
  'interviews',
  'llms.txt',
  'privacy',
  // 5Talents Rewind, the weekly show. See src/lib/podcast.ts.
  'rewind',
  'rss.xml',
  'sitemap.xml',
  'news-sitemap.xml',
  'robots.txt',
  'studio',
  'tags',
  'talent-search',
  'terms',
  'write-for-us',
])

export function isSectionSlug(value: string): value is SectionSlug {
  return (SECTION_SLUGS as readonly string[]).includes(value)
}

/**
 * Is this piece news, for Google's purposes?
 *
 * One answer, used by two places that must never disagree: the news sitemap
 * and the NewsArticle structured data on the page. Before this they were
 * decided separately - the sitemap took everything published in the window,
 * the markup took `current` and `screen` only - so a Faith news report went
 * into the news sitemap while its own JSON-LD called itself an Article.
 *
 * Pillars and clusters are excluded whatever section they sit in. They are
 * evergreen reference pages that happen to have a publication date; feeding a
 * 1,600-word country guide into a news sitemap tells Google something untrue
 * about what this site publishes.
 */
export function isNewsPiece(
  section: string | null | undefined,
  pageRole: string | null | undefined,
): boolean {
  if (!section || !isSectionSlug(section)) return false
  if (pageRole === 'pillar' || pageRole === 'cluster') return false
  return true
}
