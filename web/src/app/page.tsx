import type { Metadata } from 'next'
import Image from '@/components/SmartImage'
import Link from 'next/link'
import { sanityFetch } from '@/sanity/live'
import {
  CARDS_BY_IDS_QUERY,
  HOME_ARCHIVE_STRIP_QUERY,
  HOME_COMPACT_QUERY,
  HOME_HERO_QUERY,
  HOME_RAIL_QUERY,
  HOME_SECTIONS_QUERY,
  HOME_TAIL_QUERY,
  REWIND_LATEST_QUERY,
} from '@/sanity/queries'
import { urlFor, imgAlt, imgBlur } from '@/sanity/image'
import { clean } from '@/sanity/stega'
import { isSectionSlug } from '@/lib/sections'
import { readMostRead } from '@/lib/most-read'
import { SiteHeader } from '@/components/SiteHeader'
import { SiteFooter } from '@/components/SiteFooter'
import { AdSlot } from '@/components/AdSlot'
import { Card, CardPlaceholder, ListRow, layoutPreview, padded } from '@/components/Card'
import { Newsletter } from '@/components/Newsletter'
import { RewindLatest } from '@/components/Rewind'
import type { EpisodeCardData } from '@/lib/podcast'
import type { ArticleCardData } from '@/components/types'
import { absoluteUrl, defaultDescription, siteName, socialDescription, tagline } from '@/lib/site'

/**
 * Who publishes this site, stated once on the homepage in the form search
 * engines and AI retrieval systems read. The article pages name the same
 * organisation as their publisher, so the two join up.
 */
const siteJsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    '@id': absoluteUrl('/#organization'),
    name: siteName,
    url: absoluteUrl('/'),
    description: defaultDescription,
    foundingDate: '2012',
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl('/favicon/web-app-manifest-512x512.png'),
      width: 512,
      height: 512,
    },
    sameAs: ['https://www.instagram.com/5talentsmag/'],
    correctionsPolicy: absoluteUrl('/corrections'),
    masthead: absoluteUrl('/editorial-board'),
    publishingPrinciples: absoluteUrl('/about'),
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': absoluteUrl('/#website'),
    name: siteName,
    url: absoluteUrl('/'),
    inLanguage: 'en',
    publisher: { '@id': absoluteUrl('/#organization') },
    /**
     * Sitelinks search box. `q` is the parameter /search actually reads - see
     * the searchParams type in app/search/page.tsx - so a query handed to this
     * target lands on a real results page rather than an empty one.
     */
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: absoluteUrl('/search?q={search_term_string}'),
      },
      'query-input': 'required name=search_term_string',
    },
  },
]

/**
 * The homepage was inheriting the layout's title template and nothing else -
 * no description of its own and no explicit canonical. `absolute` stops the
 * template appending " — 5Talents Magazine" to a title that already ends in it.
 *
 * The share image comes from app/opengraph-image.tsx, which Next applies to
 * every route that does not export one.
 */
export const metadata: Metadata = {
  title: { absolute: `${siteName} — ${tagline}` },
  description: defaultDescription,
  alternates: { canonical: '/' },
  // Next replaces the parent openGraph object wholesale rather than merging
  // into it, so siteName and locale have to be restated here or they vanish
  // from the page that most needs them. Same in [section]/[slug].
  openGraph: {
    type: 'website',
    siteName,
    locale: 'en_IN',
    title: `${siteName} — ${tagline}`,
    description: socialDescription,
    url: '/',
  },
  twitter: { card: 'summary_large_image', description: socialDescription },
}

/**
 * Homepage.
 *
 * Structure adapted from relevantmagazine.com, measured 28 Aug 2026. Their
 * homepage runs to 18,263px and reduces to a repeating pattern:
 *
 *     leaderboard
 *     masthead
 *     three portrait hero cards          (396 x 520)
 *     leaderboard
 *     five compact cards + right rail    (216 x 144)
 *     leaderboard  ->  "The Latest"
 *     leaderboard  ->  section block     (one feature + three standard)
 *     leaderboard  ->  section block
 *     ...
 *     long tail of list rows
 *     leaderboard
 *     footer
 *
 * A leaderboard immediately before every section heading is the whole ad
 * strategy, and it is worth copying. The typography, palette and card styling
 * stay ours - the density comes from them, the voice does not.
 */

const HOME_SECTION_ORDER = [
  'screen',
  'current',
  'faith',
  'culture',
  'work-money',
  'heritage',
  'technology',
  'wellbeing',
  'campus',
]

function homeRank(slug: string | null | undefined): number {
  const i = HOME_SECTION_ORDER.indexOf(slug ?? '')
  return i === -1 ? HOME_SECTION_ORDER.length : i
}

type SectionBlock = {
  name?: string | null
  slug?: string | null
  description?: string | null
  articles?: ArticleCardData[] | null
}

export default async function HomePage() {
  const [hero, compact, sections, rail, tail, issues, rewind] = await Promise.all([
    sanityFetch({ query: HOME_HERO_QUERY }),
    sanityFetch({ query: HOME_COMPACT_QUERY }),
    sanityFetch({ query: HOME_SECTIONS_QUERY }),
    sanityFetch({ query: HOME_RAIL_QUERY }),
    sanityFetch({ query: HOME_TAIL_QUERY }),
    sanityFetch({ query: HOME_ARCHIVE_STRIP_QUERY }),
    sanityFetch({ query: REWIND_LATEST_QUERY }),
  ])

  const heroCards = padded((hero.data ?? []) as ArticleCardData[], 3)
  const compactCards = padded((compact.data ?? []) as ArticleCardData[], 5)
  /**
   * The rail: GA4 ranking when we have one, recency when we do not.
   *
   * `mostRead` is five article ids with completion counts, refreshed daily by
   * the cron. Cards are resolved from Sanity afterwards so headlines and images
   * are never stale, and a piece retracted since the ranking was computed drops
   * out - the query only returns live articles.
   *
   * When the table is empty - before the first cron run, or if GA4 is
   * unreachable - this falls back to the recency query. The heading and the
   * rank numbers follow: see `railRanked` below. A list that cannot prove it is
   * most-read does not get to call itself that.
   */
  const mostRead = await readMostRead()
  let railCards: ArticleCardData[] = []
  if (mostRead.length > 0) {
    const ids = mostRead.map((row) => row.article_id)
    const { data } = await sanityFetch({ query: CARDS_BY_IDS_QUERY, params: { ids } })
    const byId = new Map(((data ?? []) as ArticleCardData[]).map((a) => [a._id, a]))
    railCards = ids.map((id: string) => byId.get(id)).filter(Boolean) as ArticleCardData[]
  }
  const railRanked = railCards.length > 0
  if (!railRanked) railCards = ((rail.data ?? []) as ArticleCardData[]).slice(0, 5)
  const tailCards = padded((tail.data ?? []) as ArticleCardData[], layoutPreview ? 6 : 0)

  // Sanity's `ordering` field drives the nav. The homepage runs its own order,
  // ranked by real readership: GA4 from 19 Sep 2026 on. Everything on 18 Sep
  // is excluded - an AI-assistant referral burst of fake views (~200 identical
  // hits per page, and 2,400 on the prayer-circle piece, which has had zero
  // real views since). Screen and Current lead because that is where readers
  // actually are. Re-rank from GA4 monthly while the sample is small.
  // A section missing from this list falls to the end in nav order.
  const blocks = ((sections.data ?? []) as SectionBlock[])
    .filter((s) => isSectionSlug(clean(s.slug) ?? ''))
    .sort((a, b) => homeRank(clean(a.slug)) - homeRank(clean(b.slug)))

  return (
    <>
      {/* Gutter skyscrapers, fixed in the dead margin either side of the
          measure. CSS hides them entirely below 1500px wide or 740px tall -
          they are never shrunk into a narrow screen. */}
      <AdSlot slot="I" className="gutter gutter--left" />
      <AdSlot slot="J" className="gutter gutter--right" />

      {/* Slot A. Off in siteSettings by default - an above-fold leaderboard is
          the most reliable way to wreck LCP. Relevant runs one here anyway. */}
      <div className="wrap adband adband--lead">
        <AdSlot slot="A" />
      </div>

      <SiteHeader />

      <main>
        {/* The wordmark in the header is an image-and-link lockup, not a
            heading, so the homepage shipped with no h1 at all - every other
            page has one. Visually hidden rather than displayed: the design
            leads with the hero cards, and a visible title above them would
            be redundant with the masthead. */}
        <h1 className="visually-hidden">
          5Talents Magazine &mdash; discovering talents for God&rsquo;s kingdom
        </h1>

        {/* ---- Hero: three portrait cards ------------------------------- */}
        <section className="wrap hero-row" aria-label="Featured">
          <div className="grid-3">
            {heroCards.map((article, i) =>
              article ? (
                <Card
                  key={article._id}
                  article={article}
                  shape="portrait"
                  /* All three are above the fold on a desktop, so any of them
                     can be the LCP. Only the first is above the fold on a
                     phone, where grid-3 collapses to one column. So: preload
                     the first, load the other two eagerly but without a
                     preload competing for a phone's first bytes. */
                  priority={i === 0}
                  eager={i > 0}
                  showDeck={false}
                />
              ) : (
                <CardPlaceholder key={`hero-${i}`} shape="portrait" />
              ),
            )}
          </div>
        </section>

        {/* The homepage runs slot F three times. Each needs its own seed or all
            three show the same advertiser stacked down one page. */}
        <div className="wrap adband">
          <AdSlot slot="F" seed="home-top" />
        </div>

        {/* ---- The Latest + rail ---------------------------------------- */}
        <div className="wrap rail-layout">
          <section aria-labelledby="latest-head">
            <div className="sechead">
              <h2 className="brush-rule" id="latest-head">
                The latest
              </h2>
            </div>
            <div className="grid-compact">
              {compactCards.map((article, i) =>
                article ? (
                  <Card key={article._id} article={article} shape="compact" showDeck={false} />
                ) : (
                  <CardPlaceholder key={`compact-${i}`} shape="compact" />
                ),
              )}
            </div>
          </section>

          <aside className="rail" aria-label="More from 5Talents">
            <div className="rail__sticky">
              <div className="sechead">
                <h2 className="brush-rule">{railRanked ? 'Most read this month' : 'More stories'}</h2>
              </div>
              {railCards.length > 0 ? (
                <ol className="listrows">
                  {railCards.map((article, i) => (
                    /* The number is a rank only when it ranks something. On
                       the recency fallback it is just a position, so it is not
                       shown at all. */
                    <ListRow key={article._id} article={article} rank={railRanked ? i + 1 : undefined} />
                  ))}
                </ol>
              ) : (
                <p className="empty">Nothing published yet.</p>
              )}

              {/* Slot D (300x600) used to sit here. A skyscraper under a short
                  Most-read list left more empty rail than list, and an unsold
                  one is just a hole. Bring it back when there is an advertiser
                  for it — and consider 300x250 rather than 300x600, which is
                  the size the rail actually has room for. */}
            </div>
          </aside>
        </div>

        {/* Slot A again, and deliberately. A leaderboard above the masthead is
            the first thing a phone shows and the last thing a reader wants, so
            below 700px the lead band is hidden and this one takes over - the
            same booking, met between The Latest and Rewind instead of before
            the magazine has introduced itself. Only ever one of the two is
            displayed. Both resolve to the same advertiser from the same seed,
            so the duplicate costs a few hundred bytes of markup and no second
            image request: the URL is identical and the browser has it cached. */}
        <div className="wrap adband adband--mobile">
          <AdSlot slot="A" />
        </div>

        {/* ---- 5Talents Rewind ------------------------------------------
            The newest episode of the weekly show, straight after The Latest.
            Relevant puts its podcast's latest episode high on the homepage
            for the same reason: it is the one thing that changes every week
            and is not an article. Renders nothing until an episode is live. */}
        <RewindLatest episode={(rewind.data ?? null) as EpisodeCardData | null} />

        {/* ---- Section blocks ------------------------------------------- */}
        {blocks.map((block) => {
          // One lead card plus a 2x2 grid beside it.
          const articles = padded(block.articles ?? [], layoutPreview ? 5 : 0)
          if (articles.length === 0) return null
          const slug = clean(block.slug)

          return (
            <div key={slug}>
              <div className="wrap adband">
                <AdSlot slot="F" seed={`home-${slug}`} />
              </div>

              <section className="wrap section-block" aria-labelledby={`sec-${slug}`}>
                <div className="sechead">
                  <h2 className="brush-rule" id={`sec-${slug}`}>
                    {block.name}
                  </h2>
                  <Link href={`/${slug}`}>
                    All {block.name?.toLowerCase()} <span aria-hidden="true">→</span>
                  </Link>
                </div>

                <div className="section-grid">
                  <div className="section-grid__lead">
                    {articles[0] ? (
                      <Card article={articles[0]} shape="feature" showSection={false} />
                    ) : (
                      <CardPlaceholder shape="feature" />
                    )}
                    {block.description && <p className="section-desc">{block.description}</p>}
                  </div>
                  <div className="section-grid__rest">
                    {articles.slice(1).map((article, i) =>
                      article ? (
                        <Card
                          key={article._id}
                          article={article}
                          shape="standard"
                          showSection={false}
                          showDeck={false}
                        />
                      ) : (
                        <CardPlaceholder key={`${slug}-${i}`} shape="standard" />
                      ),
                    )}
                  </div>
                </div>
              </section>
            </div>
          )
        })}

        <Newsletter />

        {/* ---- Archive strip -------------------------------------------- */}
        {(issues.data ?? []).length > 0 && (
          <section className="archive">
            <div className="wrap">
              <div className="sechead">
                <h2 className="brush-rule">From the archive</h2>
                <Link href="/archive">
                  All 20 issues <span aria-hidden="true">→</span>
                </Link>
              </div>
              <div className="covers">
                {(issues.data ?? []).map((issue) => (
                  <figure key={issue._id}>
                    <Link href={`/archive/${clean(issue.slug)}`}>
                      {issue.coverImage?.asset?.url && (
                        <Image
                          src={urlFor(issue.coverImage).width(320).url()}
                          alt={imgAlt(issue.coverImage, `${clean(issue.title) ?? ''} cover`)}
                          width={160}
                          height={222}
                          sizes="160px"
                          placeholder={imgBlur(issue.coverImage) ? 'blur' : 'empty'}
                          blurDataURL={imgBlur(issue.coverImage)}
                        />
                      )}
                      <figcaption>{issue.title}</figcaption>
                    </Link>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ---- Long tail ------------------------------------------------ */}
        {tailCards.length > 0 && (
          <section className="wrap section-block" aria-labelledby="more-head">
            <div className="sechead">
              <h2 className="brush-rule" id="more-head">
                More from 5Talents
              </h2>
            </div>
            <ol className="listrows listrows--tail">
              {tailCards.map((article, i) =>
                article ? (
                  <ListRow key={article._id} article={article} />
                ) : (
                  <li className="listrow listrow--placeholder" key={`tail-${i}`}>
                    <div className="listrow__frame" />
                    <div>
                      <h3 className="listrow__title">A headline of roughly this length</h3>
                      <p className="listrow__meta">Section · Byline</p>
                    </div>
                  </li>
                ),
              )}
            </ol>
          </section>
        )}

        <div className="wrap adband">
          <AdSlot slot="F" seed="home-foot" />
        </div>
      </main>

      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
      />
    </>
  )
}
