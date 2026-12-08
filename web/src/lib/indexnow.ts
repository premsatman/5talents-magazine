/**
 * IndexNow: tell Bing (and Yandex, Naver, Seznam, Yep; Yahoo, DuckDuckGo,
 * Ecosia and Copilot through Bing) that a URL is new or changed.
 *
 * Google does not take part. For Google the sitemaps do this job.
 *
 * The key is public by design. IndexNow proves ownership by fetching
 * https://www.5talentsmag.com/<key>.txt, which lives in web/public/. The same
 * key is used by scripts/indexnow.mjs for one-off manual pings.
 *
 * Called from two places:
 *   - /api/indexnow       Sanity webhook, the moment an article is published
 *   - /api/indexnow/cron  daily sweep for articles that were scheduled ahead
 *                         and went live without anyone pressing Publish
 */
import { absoluteUrl, siteUrl } from '@/lib/site'
import { isSectionSlug } from '@/lib/sections'

export const INDEXNOW_KEY = 'b26d72876fb816a1df92ee9f19d6be05'

export type IndexableArticle = {
  slug?: string | null
  section?: string | null
  publishedAt?: string | null
  noIndex?: boolean | null
  retracted?: boolean | null
}

/**
 * The URLs worth pinging for an article, or none if it should not be pinged:
 * not live yet, retracted, noindexed, or in a section that is not deployed.
 * Pinging a URL that 404s or is noindexed costs trust with Bing.
 */
export function urlsFor(article: IndexableArticle, now = Date.now()): string[] {
  const { slug, section, publishedAt } = article
  if (!slug || !section || !isSectionSlug(section)) return []
  if (!publishedAt || Date.parse(publishedAt) > now) return []
  if (article.retracted || article.noIndex) return []
  // The section page changes too: the new piece is now at the top of it.
  return [absoluteUrl(`/${section}/${slug}`), absoluteUrl(`/${section}`)]
}

/**
 * How recent an edit must be to be the edit this webhook is reporting.
 *
 * Generous on purpose. The webhook fires within seconds, so a tight window
 * would work - but an editor who back-dates contentUpdatedAt by a few hours,
 * or publishes a piece some time after setting the date, would silently lose
 * the ping. A day costs us only the occasional duplicate.
 */
const RECENT_MS = 24 * 60 * 60 * 1000

export type RevisableArticle = IndexableArticle & { contentUpdatedAt?: string | null }

/**
 * What one webhook delivery is worth pinging, and why.
 *
 * The Sanity webhook fires on every Update, which means every automated edit
 * too - an internal-linking pass, a tag change, an image swap. Between 23 Sep
 * and 6 Dec 2026 that was 429 of 581 submissions: three quarters of
 * everything we told Bing was an article that had not actually changed.
 *
 * Bing does not punish the volume (its crawl rate was 13.1% on batch-edit days
 * against 14.1% on normal ones, so the re-pings cost no trust) but it does
 * crawl roughly a fixed proportion of what it is told. Every re-ping of an
 * unchanged article is therefore crawl budget not spent on a new story.
 *
 * contentUpdatedAt is the signal, and it already exists for exactly this: the
 * schema defines it as "set this only when the text itself was edited by a
 * person", explicitly not for automated edits. So:
 *
 *   - newly published  ->  the article and its section index, which has
 *                          genuinely changed: the piece is now at the top of it
 *   - genuinely revised ->  the article alone. A revision does not change what
 *                          the section index shows.
 *   - anything else     ->  nothing
 *
 * Residual case left unsolved: an article published within RECENT_MS that is
 * then touched by an automated pass still re-pings, because publishedAt alone
 * cannot distinguish the two. Batch passes run over older pieces, so this is
 * rare, and fixing it properly needs per-URL state we do not keep.
 */
export function pingPlan(article: RevisableArticle, now = Date.now()): { urls: string[]; reason: string } {
  // urlsFor owns every question about whether these URLs are real. Its first
  // entry is the article, its second the section index.
  const [articleUrl, sectionUrl] = urlsFor(article, now)
  if (!articleUrl) return { urls: [], reason: 'not live, noindexed or retracted' }

  const published = Date.parse(article.publishedAt ?? '')
  if (Number.isFinite(published) && now - published <= RECENT_MS) {
    return { urls: [articleUrl, sectionUrl], reason: 'newly published' }
  }

  const revised = Date.parse(article.contentUpdatedAt ?? '')
  if (Number.isFinite(revised) && now - revised <= RECENT_MS) {
    return { urls: [articleUrl], reason: 'content revised' }
  }

  return { urls: [], reason: 'no publish or human revision in the last 24h' }
}

export async function submitToIndexNow(urls: string[]): Promise<{ status: number; sent: string[] }> {
  const unique = [...new Set(urls)]
  if (unique.length === 0) return { status: 204, sent: [] }

  // Only ever ping the production host. A preview deployment or a laptop
  // must not submit localhost or preview URLs under the real key.
  if (process.env.VERCEL_ENV !== 'production') return { status: 204, sent: [] }

  const host = new URL(siteUrl).host
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host,
      key: INDEXNOW_KEY,
      keyLocation: `${siteUrl}/${INDEXNOW_KEY}.txt`,
      urlList: unique,
    }),
  })
  return { status: res.status, sent: unique }
}
