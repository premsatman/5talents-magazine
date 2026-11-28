import Link from 'next/link'
import { clean } from '@/sanity/stega'
import { articleHref, editorialEmail, siteName } from '@/lib/site'
import { formatDate } from '@/lib/format'
import { blockText, headingId } from '@/lib/heading-id'
import { Card } from './Card'
import { CiteCopy } from './CiteCopy'
import { OutboundLink } from './OutboundLink'
import type { ArticleCardData } from './types'

/**
 * Country pillar and cluster pages.
 *
 * A pillar ("Christianity in Vietnam") and its clusters ("Catholic Church in
 * Vietnam") are ordinary articles with pageRole set. What makes them reference
 * pages is drawn here, from two places: the article's own review fields, and
 * the `country` document that holds every figure with its year and source.
 *
 * House rules these components enforce by construction:
 * - No figure is shown without its year and its source.
 * - "Measured" and "estimate" are labelled, never implied.
 * - Nothing here is an ad or a sponsor slot. The page switches ads off when
 *   pageRole is pillar or cluster; see the article route.
 */

export type PillarFact = {
  _key: string
  label?: string | null
  value?: string | null
  year?: number | null
  basis?: string | null
  sourceName?: string | null
  sourceUrl?: string | null
  checkedOn?: string | null
  atAGlance?: boolean | null
  note?: string | null
}

export type PillarLink = {
  _id: string
  title?: string | null
  slug?: string | null
  section?: string | null
  clusterTopic?: string | null
}

export type PillarData = {
  pageRole?: string | null
  clusterTopic?: string | null
  lastReviewedAt?: string | null
  nextReviewDue?: string | null
  changeLog?: { _key: string; date?: string | null; note?: string | null }[] | null
  country?: {
    _id: string
    name?: string | null
    facts?: PillarFact[] | null
  } | null
  parent?: PillarLink | null
  pillar?: PillarLink | null
  clusters?: PillarLink[] | null
  reports?: ArticleCardData[] | null
} | null

export function isReferencePage(data: PillarData): boolean {
  const role = clean(data?.pageRole)
  return role === 'pillar' || role === 'cluster'
}

const TOPIC_LABELS: Record<string, string> = {
  catholic: 'Catholic',
  protestant: 'Protestant',
  music: 'Music & worship',
  screen: 'Film & screen',
  work: 'Faith & work',
  authors: 'Authors & books',
  education: 'Education',
  events: 'Events & conferences',
}

function Source({ fact, slug }: { fact: PillarFact; slug: string }) {
  const name = clean(fact.sourceName) ?? 'Source'
  const url = clean(fact.sourceUrl)
  return url ? (
    <OutboundLink href={url} placement="sources" kind="source" slug={slug}>
      {name}
    </OutboundLink>
  ) : (
    <>{name}</>
  )
}

/** The strip under the headline: when a person last checked the page. */
export function PillarReviewStrip({ data, sourceCount }: { data: PillarData; sourceCount: number }) {
  if (!isReferencePage(data)) return null
  const role = clean(data?.pageRole)
  const country = clean(data?.country?.name)
  return (
    <div className="pillar-strip">
      <span className="pillar-strip__kind">
        {role === 'pillar' ? 'Country guide' : 'Topic guide'}
        {country ? ` · ${country}` : ''}
      </span>
      {data?.lastReviewedAt && (
        <span>
          <strong>Last reviewed</strong> {formatDate(clean(data.lastReviewedAt))}
        </span>
      )}
      {data?.nextReviewDue && (
        <span>
          <strong>Next review</strong> {formatDate(clean(data.nextReviewDue))}
        </span>
      )}
      {sourceCount > 0 && (
        <a href="#sources-head">
          {sourceCount} {sourceCount === 1 ? 'source' : 'sources'}
        </a>
      )}
      <a href="#how-to-cite">How to cite</a>
      <a href="#report-a-fact">Report a wrong fact</a>
      {(data?.changeLog ?? []).length > 0 && <a href="#change-log">Change log</a>}
    </div>
  )
}

/** A cluster page says which country page it belongs to. */
export function PillarParent({ data }: { data: PillarData }) {
  const up = data?.parent ?? data?.pillar
  if (!up?.slug || !up.section) return null
  return (
    <p className="pillar-up">
      Part of{' '}
      <Link href={articleHref(clean(up.section), clean(up.slug))}>{up.title}</Link>
    </p>
  )
}

/** Contents, built from the body's own subheads so it can never be out of date. */
export function PillarContents({ body }: { body: unknown }) {
  const blocks = Array.isArray(body) ? (body as { _type?: string; style?: string }[]) : []
  const heads = blocks
    .filter((b) => clean(b?._type) === 'block' && clean(b?.style) === 'h2')
    .map((b) => clean(blockText(b)) ?? '')
    .filter(Boolean)
  if (heads.length < 3) return null
  return (
    <nav className="pillar-contents" aria-labelledby="pillar-contents-head">
      <h2 id="pillar-contents-head">Contents</h2>
      <ol>
        {heads.map((h) => (
          <li key={h}>
            <a href={`#${headingId(h)}`}>{h}</a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** The box in the rail: the handful of figures a reader came for. */
export function PillarAtAGlance({ data, slug }: { data: PillarData; slug: string }) {
  const facts = (data?.country?.facts ?? []).filter((f) => f?.atAGlance && f.label && f.value)
  if (facts.length === 0) return null
  const checked = facts
    .map((f) => clean(f.checkedOn))
    .filter((d): d is string => Boolean(d))
    .sort()
    .pop()
  return (
    <section className="pillar-glance" aria-labelledby="pillar-glance-head">
      <h2 id="pillar-glance-head">At a glance</h2>
      <dl>
        {facts.slice(0, 6).map((f) => (
          <div key={f._key}>
            <dt>{f.label}</dt>
            <dd>
              <strong>{f.value}</strong>
              <span>
                {f.year ? `${f.year} · ` : ''}
                <Source fact={f} slug={slug} />
              </span>
            </dd>
          </div>
        ))}
      </dl>
      {checked && <p className="pillar-glance__foot">Figures checked {formatDate(checked)}.</p>}
    </section>
  )
}

/** Every figure, with its year, its source and whether it was counted or estimated. */
export function PillarNumbers({ data, slug }: { data: PillarData; slug: string }) {
  const facts = (data?.country?.facts ?? []).filter((f) => f?.label && f.value)
  if (facts.length === 0) return null
  return (
    <section className="pillar-numbers" aria-labelledby="pillar-numbers-head">
      <h2 id="pillar-numbers-head">The figures and where they come from</h2>
      <div className="pillar-numbers__scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Figure</th>
              <th scope="col">Year</th>
              <th scope="col">Source</th>
              <th scope="col">Type</th>
            </tr>
          </thead>
          <tbody>
            {facts.map((f) => (
              <tr key={f._key}>
                <th scope="row">{f.label}</th>
                <td>{f.value}</td>
                <td>{f.year ?? ''}</td>
                <td>
                  <Source fact={f} slug={slug} />
                </td>
                <td>{clean(f.basis) === 'estimate' ? 'Estimate' : 'Measured'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** The cluster pages under a pillar, and the reporting under either. */
export function PillarGoDeeper({ data }: { data: PillarData }) {
  const clusters = (data?.clusters ?? []).filter((c) => c?.slug && c.section)
  const reports = (data?.reports ?? []).filter(Boolean)
  if (clusters.length === 0 && reports.length === 0) return null
  const country = clean(data?.country?.name)
  return (
    <>
      {clusters.length > 0 && (
        <section className="pillar-deeper" aria-labelledby="pillar-deeper-head">
          <h2 id="pillar-deeper-head">Go deeper</h2>
          <ul>
            {clusters.map((c) => (
              <li key={c._id}>
                <Link href={articleHref(clean(c.section), clean(c.slug))}>
                  <span className="pillar-deeper__topic">
                    {TOPIC_LABELS[clean(c.clusterTopic) ?? ''] ?? 'Topic guide'}
                  </span>
                  <span className="pillar-deeper__title">{c.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {reports.length > 0 && (
        <section className="related" aria-labelledby="pillar-reports-head">
          <div className="sechead">
            <h2 className="brush-rule" id="pillar-reports-head">
              {country ? `Latest reporting from ${country}` : 'Latest reporting'}
            </h2>
          </div>
          <div className="grid-compact">
            {reports.slice(0, 6).map((item) => (
              <Card key={item._id} article={item} shape="compact" showDeck={false} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}

/** For students and researchers: how to cite the page, and what has changed on it. */
export function PillarResearch({
  data,
  title,
  url,
}: {
  data: PillarData
  title: string
  url: string
}) {
  if (!isReferencePage(data)) return null
  const reviewed = clean(data?.lastReviewedAt)
  const citation = `${siteName}. "${title}." ${
    reviewed ? `Last reviewed ${formatDate(reviewed)}. ` : ''
  }${url}`
  const log = (data?.changeLog ?? []).filter((c) => c?.note)
  return (
    <section className="pillar-research" aria-labelledby="how-to-cite">
      <div className="pillar-cite">
        <h2 id="how-to-cite">How to cite this page</h2>
        <p className="pillar-cite__text">{citation}</p>
        <CiteCopy text={citation} />
      </div>
      {/* Prem, 28 Nov 2026: every reference page asks to be corrected. The
          address is printed as well as linked, because a mailto link does
          nothing for a reader with no mail app set up. */}
      <div className="pillar-fix">
        <h2 id="report-a-fact">Found a wrong fact?</h2>
        <p>
          If a figure, a date or a name on this page is wrong, or you have a newer source, tell us
          and we will check it and correct the page. Write to{' '}
          <a
            href={`mailto:${editorialEmail}?subject=${encodeURIComponent(`Correction: ${title}`)}`}
          >
            {editorialEmail}
          </a>{' '}
          or use the <Link href="/contact">contact page</Link>. Every change is recorded in the
          change log, and our <Link href="/corrections">corrections policy</Link> explains how.
        </p>
      </div>
      {log.length > 0 && (
        <div className="pillar-log">
          <h2 id="change-log">Change log</h2>
          <ul>
            {log.map((c) => (
              <li key={c._key}>
                {c.date ? <strong>{formatDate(clean(c.date))}</strong> : null}
                {c.date ? ' — ' : ''}
                {c.note}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
