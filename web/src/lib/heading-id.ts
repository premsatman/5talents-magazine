/**
 * The id a body subhead is given, and the id the pillar contents list links to.
 *
 * One function used by both, so the two can never drift apart. ASCII only:
 * Vietnamese and other accented headings are folded to their base letters, so
 * "Phát Diệm" becomes "phat-diem" rather than an encoded fragment.
 */
export function headingId(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

type Span = { text?: string }
type HeadingBlock = { _type?: string; style?: string; children?: Span[] }

/** The plain text of a Portable Text block. */
export function blockText(block: HeadingBlock | null | undefined): string {
  return (block?.children ?? []).map((c) => c?.text ?? '').join('')
}
