import Image from '@/components/SmartImage'
import Link from 'next/link'
import { PortableText, type PortableTextComponents } from '@portabletext/react'
import { type ImageLike } from '@/sanity/image'
import { resolveMedia, type ExternalImage } from '@/sanity/media'
import { clean } from '@/sanity/stega'
import { AdSlot } from './AdSlot'
import { OutboundLink } from './OutboundLink'
import { blockText, headingId } from '@/lib/heading-id'

type Block = { _type?: string; style?: string; [key: string]: unknown }

/**
 * A picture inside the article.
 *
 * Rendered at just under half the measure and centred, so it reads as an
 * illustration within the piece rather than a second hero. The hero is the
 * full-width photograph; anything below it competing at that size flattens the
 * hierarchy of the page.
 *
 * The request is 800px wide, not 1200. At 46% of a 68ch measure the image
 * paints around 320px, so 800 covers a 2x screen with room to spare - asking
 * for 1200 was serving well over twice the pixels the slot uses, on the
 * connections least able to afford them.
 */
function BodyImage({ sanity, external }: { sanity?: ImageLike; external?: ExternalImage }) {
  const media = resolveMedia(sanity, external, { width: 1400 })
  if (!media) return null
  return (
    <figure className="bodyfig">
      <Image
        src={media.src}
        alt={media.alt}
        width={media.width}
        height={media.height}
        sizes="(max-width: 760px) 100vw, 700px"
        placeholder={media.blur ? 'blur' : 'empty'}
        blurDataURL={media.blur}
      />
      {media.caption && <figcaption>{media.caption}</figcaption>}
    </figure>
  )
}

const components: PortableTextComponents = {
  block: {
    // An id on every subhead, so a pillar page's contents list - and anyone
    // else - can link straight to a section. Same function the contents list
    // uses, so the two cannot disagree.
    h2: ({ children, value }) => {
      const id = headingId(clean(blockText(value as { children?: { text?: string }[] })) ?? '')
      return <h2 id={id || undefined}>{children}</h2>
    },
    blockquote: ({ children }) => (
      <blockquote>
        <p>{children}</p>
      </blockquote>
    ),
  },
  marks: {
    // The brush stroke as an inline highlighter. Design system s2: restraint is
    // the whole game - one highlight per screen.
    highlight: ({ children }) => <span className="brush">{children}</span>,
    link: ({ children, value }) => {
      const href = clean((value as { href?: string } | undefined)?.href) ?? '#'
      const external = /^https?:\/\//.test(href)
      return external ? (
        <OutboundLink href={href} placement="body" kind="inline">
          {children}
        </OutboundLink>
      ) : (
        <Link href={href}>{children}</Link>
      )
    },
  },
  types: {
    image: ({ value }) => <BodyImage sanity={value as ImageLike} />,
    // The same picture hosted on Cloudinary rather than uploaded. Renders
    // identically - see sanity/media.ts.
    externalImage: ({ value }) => <BodyImage external={value as ExternalImage} />,
    /**
     * Instagram's own embed page in an iframe, rather than their embed.js.
     * No third-party script on our page, nothing loads until it scrolls near,
     * and the post's owner keeps control: delete it and it goes from here.
     */
    instagramEmbed: ({ value }) => {
      const m = /instagram\.com\/(p|reel)\/([\w-]+)/.exec((value?.url as string) ?? '')
      if (!m) return null
      return (
        <figure className="igembed">
          <iframe
            src={`https://www.instagram.com/${m[1]}/${m[2]}/embed/captioned/`}
            title={(value?.caption as string) || 'Instagram post'}
            loading="lazy"
            scrolling="no"
          />
          {value?.caption ? <figcaption>{value.caption as string}</figcaption> : null}
        </figure>
      )
    },
    verse: ({ value }) => (
      <figure className="verse">
        <p>{(value?.text as string) ?? ''}</p>
        {value?.attribution ? <figcaption>{value.attribution as string}</figcaption> : null}
      </figure>
    ),
    /**
     * The magazine speaking, not the author. Set apart from the body so a
     * reader can tell at a glance that the voice has changed - and given
     * `role="note"` so that distinction survives for a screen reader, which
     * would otherwise hear it as another paragraph of the article.
     */
    editorsNote: ({ value }) => {
      const correction = clean(value?.kind as string | undefined) === 'correction'
      return (
        <aside
          className={[
            'ednote',
            value?.placement === 'foot' ? 'ednote--foot' : '',
            correction ? 'ednote--correction' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          role="note"
        >
          <p className="ednote__label">{correction ? 'Correction' : 'Editor’s note'}</p>
          <p>{(value?.text as string) ?? ''}</p>
        </aside>
      )
    },
    pullQuote: ({ value }) => {
      const quote = (value?.quote as string | undefined) ?? ''
      const phrase = (value?.highlightPhrase as string | undefined) || undefined
      // Cleaned before indexOf - a branded needle never matches a branded
      // haystack at the position you expect.
      const cleanQuote = clean(quote) ?? ''
      const cleanPhrase = phrase ? (clean(phrase) ?? '') : ''
      const index = cleanPhrase ? cleanQuote.indexOf(cleanPhrase) : -1

      return (
        <blockquote>
          <p>
            {index >= 0 && cleanPhrase ? (
              <>
                {cleanQuote.slice(0, index)}
                <span className="brush">{cleanPhrase}</span>
                {cleanQuote.slice(index + cleanPhrase.length)}
              </>
            ) : (
              quote
            )}
          </p>
          {value?.attribution && <cite>{value.attribution}</cite>}
        </blockquote>
      )
    },
  },
}

/**
 * Renders the body and injects the in-article ad slots at the positions from
 * blueprint s7: slot B after paragraph 3, slot C after paragraph 8.
 *
 * The count is of paragraphs specifically, not of blocks, so a subhead or an
 * image does not push an ad earlier than intended.
 *
 * The ad opens the chunk it belongs to rather than closing the one before it.
 * That is what lets the text wrap: a unit sitting *between* two blocks of prose
 * can only ever be a full-width band, whereas one floated at the head of the
 * following block has paragraphs running down beside it. Same position in the
 * reading order, a fraction of the vertical space.
 */
export function PortableBody({
  value,
  seed,
  section,
  adsOff = false,
}: {
  value: unknown
  seed?: string
  /** Sensitive stories (suicide, abuse, a death): no in-body ads at all. */
  adsOff?: boolean
  /** Passed through to the in-body slots so section-targeted bookings apply. */
  section?: string
}) {
  const blocks = (value ?? []) as Block[]
  if (!Array.isArray(blocks) || blocks.length === 0) return null

  const chunks: { blocks: Block[]; adBefore?: 'B' | 'C' }[] = []
  let current: Block[] = []
  let paragraphs = 0
  let pending: 'B' | 'C' | undefined

  const flush = (next?: 'B' | 'C') => {
    chunks.push({ blocks: current, adBefore: pending })
    pending = next
    current = []
  }

  /*
   * Only real paragraphs count, never list items: a bullet list is one unit,
   * and an ad must never land between its items (it split a "What to know"
   * box in two on 22 Sep 2026). Slot C only runs on long reads; a 600-word
   * piece with two ads in its body reads as an ad page with text around it.
   */
  const isPara = (b: Block) =>
    clean(b._type) === 'block' &&
    (clean(b.style) ?? 'normal') === 'normal' &&
    !(b as { listItem?: string }).listItem
  const totalParagraphs = blocks.filter(isPara).length
  const slotB = adsOff ? 0 : 3
  const slotC = adsOff || totalParagraphs < 14 ? 0 : 9

  /*
   * The count says WHEN the ad is due; this says WHERE it may land.
   *
   * `.body h2, .body h3 { clear: both }` in globals.css, which is right - a
   * subhead squeezed beside a 336px float reads as broken. But the two rules
   * fought each other: the chunk flushed the instant the paragraph count was
   * reached, so when the next block happened to be a subhead, the ad opened a
   * chunk that began by clearing the ad. The float was cancelled on the line
   * below it and the unit became a full-width band with dead space to its
   * right - the exact layout floating was introduced to avoid.
   *
   * So the ad now waits for a paragraph. When it is due, `want` is set, and
   * the chunk is only broken once a real paragraph turns up to open it. A
   * subhead in between simply stays with the text above, and the ad lands
   * under it with the whole run of prose beneath to wrap around.
   *
   * If no paragraph ever follows - the piece ends on a subhead, a list or an
   * image - the ad is dropped rather than placed where nothing can wrap. A
   * floated ad with no text beside it is worth less than the space it takes.
   */
  let want: 'B' | 'C' | undefined

  for (const block of blocks) {
    if (want && isPara(block)) {
      flush(want)
      want = undefined
    }
    current.push(block)
    if (!isPara(block)) continue

    paragraphs += 1
    if (paragraphs === slotB) want = 'B'
    else if (paragraphs === slotC) want = 'C'
  }
  if (current.length || pending) flush()

  return (
    <>
      {chunks.map((chunk, index) => (
        <div className={index === 0 ? 'body body--opening' : 'body'} key={index}>
          {chunk.adBefore && (
            <AdSlot slot={chunk.adBefore} className="ad--inbody" seed={seed} section={section} />
          )}
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <PortableText value={chunk.blocks as any} components={components} />
        </div>
      ))}
    </>
  )
}

/** Same renderer without ad injection, for policy pages and settings prose. */
export function Prose({ value }: { value: unknown }) {
  const blocks = (value ?? []) as Block[]
  if (!Array.isArray(blocks) || blocks.length === 0) return null
  return (
    <div className="prose">
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <PortableText value={blocks as any} components={components} />
    </div>
  )
}
