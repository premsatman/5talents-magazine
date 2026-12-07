import type { Metadata } from 'next'
import Link from 'next/link'
import { sanityFetch } from '@/sanity/live'
import { GUIDES_QUERY } from '@/sanity/queries'
import { clean } from '@/sanity/stega'
import { SiteHeader } from '@/components/SiteHeader'
import { SiteFooter } from '@/components/SiteFooter'
import { articleHref, pageOg } from '@/lib/site'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Country guides',
  description:
    'Every reference page on 5Talents Magazine, arranged as it is built: a country, the cities within it, and the reporting filed under each.',
  alternates: { canonical: '/guides' },
  openGraph: pageOg('/guides'),
}

/**
 * Rebuild hourly.
 *
 * The tree changes whenever a pillar, cluster or report is published, and none
 * of those triggers a deploy. An hour keeps the index honest without running
 * the query on every request.
 */
export const revalidate = 3600

/**
 * Typed by hand rather than from types.generated.ts, for the reason set out on
 * GUIDES_QUERY: the nested subqueries make a type keyed to the exact query
 * text, and this page should build either side of `npm run typegen`.
 */
type Leaf = {
  _id: string
  title?: string | null
  slug?: string | null
  section?: string | null
  publishedAt?: string | null
}

type Cluster = {
  _id: string
  title?: string | null
  slug?: string | null
  section?: string | null
  deck?: string | null
  reports?: Leaf[] | null
}

type Pillar = {
  _id: string
  title?: string | null
  slug?: string | null
  section?: string | null
  deck?: string | null
  country?: string | null
  clusters?: Cluster[] | null
  direct?: Leaf[] | null
}

type Guides = { pillars?: Pillar[] | null; looseClusters?: Cluster[] | null }

function href(item: { section?: string | null; slug?: string | null }) {
  return articleHref(clean(item.section), clean(item.slug))
}

/**
 * A list of reports under a city or a country.
 *
 * Dated, because these are events and news rather than reference pages, and a
 * reader deciding whether to open one wants to know how old it is.
 */
function Reports({ items, label }: { items: Leaf[]; label: string }) {
  if (items.length === 0) return null
  return (
    <ul className="guide__reports" aria-label={label}>
      {items.map((item) => (
        <li key={item._id}>
          <Link href={href(item)}>{item.title}</Link>
          {item.publishedAt && (
            <span className="guide__date"> · {formatDate(item.publishedAt)}</span>
          )}
        </li>
      ))}
    </ul>
  )
}

export default async function GuidesPage() {
  const { data } = await sanityFetch({ query: GUIDES_QUERY })
  const { pillars = [], looseClusters = [] } = (data ?? {}) as unknown as Guides

  const countries = (pillars ?? []).filter((pillar) => pillar.slug && pillar.section)
  const loose = (looseClusters ?? []).filter((cluster) => cluster.slug && cluster.section)

  return (
    <>
      <SiteHeader />
      <main className="wrap">
        <div className="pagehead">
          <h1>Country guides</h1>
          <p>
            Our reference pages, arranged the way they are built: a country, the cities within it,
            and the reporting filed under each. Country and city pages carry no advertising and are
            updated as new figures are published.
          </p>
        </div>

        {countries.length === 0 && loose.length === 0 ? (
          <p className="empty">No guides published yet.</p>
        ) : (
          <div className="guides">
            {countries.map((pillar) => {
              const clusters = (pillar.clusters ?? []).filter((c) => c.slug && c.section)
              const direct = (pillar.direct ?? []).filter((r) => r.slug && r.section)
              return (
                <section className="guide" key={pillar._id}>
                  {pillar.country && <p className="guide__kicker">{pillar.country}</p>}
                  <h2 className="guide__title">
                    <Link href={href(pillar)}>{pillar.title}</Link>
                  </h2>
                  {pillar.deck && <p className="guide__deck">{pillar.deck}</p>}

                  {clusters.map((cluster) => (
                    <div className="guide__branch" key={cluster._id}>
                      <h3 className="guide__city">
                        <Link href={href(cluster)}>{cluster.title}</Link>
                      </h3>
                      {cluster.deck && <p className="guide__deck">{cluster.deck}</p>}
                      <Reports
                        items={(cluster.reports ?? []).filter((r) => r.slug && r.section)}
                        label={`Reporting filed under ${clean(cluster.title) ?? 'this city'}`}
                      />
                    </div>
                  ))}

                  {/* Reports parented straight to the country, with no city between. */}
                  {direct.length > 0 && (
                    <div className="guide__branch">
                      <h3 className="guide__city guide__city--plain">Elsewhere in {pillar.country ?? 'the country'}</h3>
                      <Reports items={direct} label="Reporting filed under this country" />
                    </div>
                  )}

                  {clusters.length === 0 && direct.length === 0 && (
                    <p className="note">No city pages under this country yet.</p>
                  )}
                </section>
              )
            })}

            {/* A cluster published without a parent. Normally empty - see GUIDES_QUERY. */}
            {loose.length > 0 && (
              <section className="guide">
                <h2 className="guide__title">Other guides</h2>
                {loose.map((cluster) => (
                  <div className="guide__branch" key={cluster._id}>
                    <h3 className="guide__city">
                      <Link href={href(cluster)}>{cluster.title}</Link>
                    </h3>
                    {cluster.deck && <p className="guide__deck">{cluster.deck}</p>}
                  </div>
                ))}
              </section>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  )
}
