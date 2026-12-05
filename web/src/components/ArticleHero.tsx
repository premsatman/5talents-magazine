import Image from '@/components/SmartImage'
import Link from 'next/link'
import { type ImageLike } from '@/sanity/image'
import { resolveMedia, type ExternalImage } from '@/sanity/media'
import { clean } from '@/sanity/stega'
import { readingTimeLabel } from '@/lib/reading-time'
import { formatDate } from '@/lib/format'
import { SponsorLabel, isSponsored } from './SponsorLabel'
import { TrailerHero } from './TrailerHero'
import { youtubeId } from './WatchIt'

/**
 * Article hero.
 *
 * Full-width photograph at the top with the headline, deck and byline set over
 * it — the same composition as the homepage lead cards, and as Relevant's
 * article pages.
 *
 * **It falls back on its own.** The overlay only runs when the source
 * photograph is at least MIN_OVERLAY_WIDTH across. The hero renders up to
 * 1200 CSS px wide, so anything smaller is being stretched, and a soft,
 * stretched photograph with white type over it looks worse than no photograph
 * at all. The 2012–14 archive shots are around 560×420 and will always take the
 * stacked treatment: same large image on top, headline underneath in the
 * measure, no scrim, nothing upscaled.
 *
 * That means the page gets better on its own as real photography arrives,
 * rather than needing anyone to remember to switch a setting.
 */
const MIN_OVERLAY_WIDTH = 1400

/**
 * ...and it has to be a landscape photograph, not merely a large one.
 *
 * Width alone was not enough. Peggy Kennedy's portrait in the June 2013 issue
 * is 1815x2024 - comfortably over the width threshold, and the wrong shape
 * entirely. Cropping a portrait to the hero's 2:1 throws away more than half
 * its height, and on a headshot that means a horizontal band across somebody's
 * eyes.
 *
 * A source has to be at least half again as wide as it is tall before the
 * overlay is allowed to crop it. Anything squarer or taller falls to the
 * stacked treatment and keeps its own proportions.
 */
const MIN_OVERLAY_RATIO = 1.5

/**
 * Sections whose lead image is usually one of our own typographic cards.
 *
 * A text card already carries words, so setting the headline over it makes
 * both unreadable. These sections always take the headline-first layout:
 * headline, then the card uncropped at its own shape. It is also the right
 * default for studio stills on Screen - Netflix's media terms say assets must
 * be used unmodified, and type laid over a still is a modification.
 */
const HEADLINE_FIRST_SECTIONS = new Set(['current', 'screen'])

type HeroArticle = {
  title?: string | null
  deck?: string | null
  kind?: string | null
  /** Per-article override of the section's usual hero treatment. */
  heroLayout?: string | null
  publishedAt?: string | null
  sponsorTier?: string | null
  wordCount?: number | null
  hero?: ImageLike
  heroExternal?: ExternalImage
  section?: { name?: string | null; slug?: string | null } | null
  authors?: ({ name?: string | null; slug?: string | null } | null)[] | null
  interviewMeta?: { isCoverStory?: string | null } | null
  sponsor?: { name?: string | null } | null
  screenMeta?: { workTitle?: string | null; trailerUrl?: string | null; trailerLabel?: string | null; trailerAsHero?: boolean | null } | null
}

export function Byline({ article }: { article: HeroArticle }) {
  const kind = clean(article.kind)
  return (
    <>
      {kind === 'interview' ? 'Interview by ' : ''}
      {(article.authors ?? []).map((author, index) => (
        <span key={author?.slug ?? index}>
          {index > 0 && ', '}
          {author?.slug ? (
            <Link href={`/authors/${clean(author.slug)}`}>{author.name}</Link>
          ) : (
            author?.name
          )}
        </span>
      ))}
      <span aria-hidden="true"> · </span>
      <time dateTime={article.publishedAt ?? undefined}>{formatDate(article.publishedAt)}</time>
      <span aria-hidden="true"> · </span>
      {readingTimeLabel(article.wordCount)}
    </>
  )
}

/**
 * Caption, section, deck and byline — everything that used to sit between the
 * photograph and the first paragraph. It now runs down the rail so the article
 * opens straight into its text.
 */
export function ArticleMeta({
  article,
  children,
  noImage = false,
}: {
  article: HeroArticle
  children?: React.ReactNode
  /** Pillar and cluster pages show no lead photograph, so no caption either. */
  noImage?: boolean
}) {
  const wide = resolveMedia(article.hero, article.heroExternal, { width: 2400, height: 1200 })
  const caption = noImage ? '' : (wide?.caption ?? '')
  const sponsored = isSponsored(article.sponsorTier)
  const coverType = clean(article.interviewMeta?.isCoverStory)
  const sectionSlug = clean(article.section?.slug)

  return (
    <div className="articlemeta">
      {caption && <p className="piecehero__caption">{caption}</p>}

      {sponsored ? (
        <SponsorLabel tier={article.sponsorTier} sponsor={article.sponsor} showNote />
      ) : (
        <span className="crumb">
          {coverType === 'cover' && 'Cover story · '}
          {coverType === 'talentSearch' && (
            <>
              <Link href="/talent-search">Talent search</Link> ·{' '}
            </>
          )}
          <Link href={`/${sectionSlug}`}>{article.section?.name}</Link>
        </span>
      )}

      {article.deck && <p className="deck">{article.deck}</p>}

      <p className="meta">
        <Byline article={article} />
      </p>

      {children}
    </div>
  )
}

export function ArticleHero({ article, noImage = false }: { article: HeroArticle; noImage?: boolean }) {
  /*
   * Pillar and cluster pages carry no lead photograph (Prem, 29 November
   * 2026): a reference page opens on its headline, and any picture sits small
   * inside the text. heroExternal stays on the document for the share card and
   * the structured data; it is only the on-page hero that is switched off.
   */
  if (noImage) {
    return (
      <header className="piecehero piecehero--stacked piecehero--plain">
        <div className="col">
          <h1>{article.title}</h1>
        </div>
      </header>
    )
  }
  // One resolver for both sources - uploaded to Sanity, or hosted on
  // Cloudinary and referenced by URL. Everything below is source-agnostic.
  const wide = resolveMedia(article.hero, article.heroExternal, { width: 2400, height: 1200 })
  const width = wide?.sourceWidth ?? 0
  const height = wide?.sourceHeight ?? 0
  // Landscape and large. Either test on its own lets the wrong picture through.
  const landscape = height > 0 && width / height >= MIN_OVERLAY_RATIO
  const overlay = Boolean(wide) && width >= MIN_OVERLAY_WIDTH && landscape

  /*
   * The editor's choice wins over the section default.
   *
   * 'auto' (the default) keeps the old behaviour: Current and Screen lead with
   * the headline because their leads are usually our own cards or studio
   * stills. A photograph in those sections can still be given the overlay, and
   * a card anywhere else can be kept out of it, one article at a time.
   *
   * A forced overlay still refuses a portrait image - type over a tall picture
   * has nowhere to sit - but it drops the width floor, because an editor asking
   * for the overlay has already looked at the picture.
   */
  const choice = clean(article.heroLayout) ?? 'auto'
  const sectionLeadsWithHeadline = HEADLINE_FIRST_SECTIONS.has(clean(article.section?.slug) ?? '')
  const headlineFirst = choice === 'headlineFirst' || (choice === 'auto' && sectionLeadsWithHeadline)
  const forcedOverlay = choice === 'overlay' && Boolean(wide) && landscape

  /* ---- Headline first: text cards and studio stills ------------------ */
  if (headlineFirst) {
    // Opt-in: the official trailer leads instead of our card.
    const trailerId = article.screenMeta?.trailerAsHero ? youtubeId(article.screenMeta?.trailerUrl) : null
    if (trailerId) {
      return (
        <header className="piecehero piecehero--card">
          <div className="col">
            <h1>{article.title}</h1>
          </div>
          <TrailerHero
            id={trailerId}
            title={clean(article.screenMeta?.workTitle) ?? clean(article.title) ?? 'Video'}
            label={clean(article.screenMeta?.trailerLabel) ?? 'Official trailer'}
          />
        </header>
      )
    }
    const card = resolveMedia(article.hero, article.heroExternal, {
      width: Math.min(Math.max(width, 1200), 2000),
    })
    return (
      <header className="piecehero piecehero--card">
        <div className="col">
          <h1>{article.title}</h1>
        </div>
        {card && (
          <figure className="piecehero__frame">
            <Image
              src={card.src}
              alt={card.alt}
              width={card.width}
              height={card.height}
              sizes="(max-width: 1100px) 100vw, 1100px"
              placeholder={card.blur ? 'blur' : 'empty'}
              blurDataURL={card.blur}
              preload
              fetchPriority="high"
            />
          </figure>
        )}
      </header>
    )
  }

  /* ---- Overlay: headline over the photograph ------------------------- */
  if ((overlay || forcedOverlay) && wide) {
    return (
      <header className="piecehero piecehero--overlay">
        <div className="piecehero__frame">
          <Image
            src={wide.src}
            alt={wide.alt}
            width={wide.width}
            height={wide.height}
            sizes="100vw"
            placeholder={wide.blur ? 'blur' : 'empty'}
            blurDataURL={wide.blur}
            preload
            fetchPriority="high"
          />
          <span className="piecehero__scrim" aria-hidden="true" />
          {/* The headline and nothing else. Section, deck and byline sit below
              the photograph, where they read at normal contrast and do not
              compete with it. Less type over a picture is almost always the
              right call - it keeps the image legible as an image. */}
          <div className="piecehero__copy">
            <h1>{article.title}</h1>
          </div>
        </div>
      </header>
    )
  }

  /* ---- Stacked: large image, headline underneath --------------------- */
  // Cap the display width at 1.3x the source. Letting a 560px archive photo
  // fill a 924px column was the exact stretching this fallback exists to
  // avoid - a smaller sharp image beats a large soft one every time. No forced
  // aspect ratio either: an archive photograph is shown at the shape it was
  // taken, not cropped to fit a slot.
  const cap = width ? Math.round(width * 1.3) : undefined
  const natural = resolveMedia(article.hero, article.heroExternal, {
    width: Math.min(Math.max(width * 2, 1200), 2000),
  })

  return (
    <header className="piecehero piecehero--stacked">
      {natural && (
        <figure className="piecehero__frame" style={cap ? { maxWidth: cap } : undefined}>
          <Image
            src={natural.src}
            alt={natural.alt}
            width={natural.width}
            height={natural.height}
            sizes={cap ? `(max-width: ${cap}px) 100vw, ${cap}px` : '100vw'}
            placeholder={natural.blur ? 'blur' : 'empty'}
            blurDataURL={natural.blur}
            preload
            fetchPriority="high"
          />
        </figure>
      )}
      <div className="col">
        <h1>{article.title}</h1>
      </div>
    </header>
  )
}
