import NextImage, { type ImageProps } from 'next/image'

import imageLoader from '@/lib/image-loader'

/**
 * Drop-in replacement for next/image that keeps the plain `src` attribute small.
 *
 * next/image writes two things for a responsive picture: a `srcset`, which
 * every browser uses to pick the width it needs, and a `src` fallback, which
 * is always the LARGEST width in deviceSizes (2048). Browsers ignore that
 * fallback, but link-preview fetchers and crawlers read `src` and nothing
 * else. In early December 2026 one of them (Meta's "HatchFeed") downloaded
 * the 2048px JPEG of a single hero thousands of times - about 1 MB a request,
 * 16 GB of Cloudinary bandwidth in a month.
 *
 * So for Cloudinary pictures that are responsive (`sizes` or `fill`), the
 * fallback is pinned to an 800px rendition - roughly an eighth of the bytes.
 * The srcset is untouched, so readers see exactly what they saw before.
 * Fixed-width images already get a small `src` (2x their width) and are left
 * alone, as are SVGs and anything not on Cloudinary.
 */
const FALLBACK_WIDTH = 800

export default function Image(props: ImageProps) {
  const { src, sizes, fill, overrideSrc } = props

  const responsive = Boolean(sizes) || Boolean(fill)
  const fallback =
    overrideSrc ??
    (responsive &&
    typeof src === 'string' &&
    src.startsWith('https://res.cloudinary.com/') &&
    !/\.svg(\?|$)/i.test(src)
      ? imageLoader({ src, width: FALLBACK_WIDTH })
      : undefined)

  return <NextImage {...props} overrideSrc={fallback} />
}
