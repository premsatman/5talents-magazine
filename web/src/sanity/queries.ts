import { defineQuery } from 'next-sanity'

/* ------------------------------------------------------------------ *
 * Fragments
 * ------------------------------------------------------------------ */

/** Cloudinary-hosted images, projected wherever an uploaded one is. */
const externalImageFragment = /* groq */ `
  url, alt, width, height, caption, credit
`

const imageFragment = /* groq */ `
  asset->{ _id, url, metadata { lqip, dimensions } },
  alt,
  caption,
  credit,
  hotspot,
  crop
`

/**
 * Publisher of record and journal particulars.
 *
 * ISSN India requires the publisher's name and complete Indian postal address
 * to be displayed on the publication, and the particulars block on its opening
 * page. Both are projected into the site chrome so they appear on every page,
 * not only on /about.
 */
const publisherFragment = /* groq */ `
  publisher { name, address, city, state, pinCode, country, email, mobile },
  particulars { startYear, frequency, subject, languages, format, issnOnline, issnPrint }
`

/** Everything a card needs and nothing more. */
const cardFragment = /* groq */ `
  _id,
  title,
  "slug": slug.current,
  deck,
  kind,
  publishedAt,
  sponsorTier,
  "section": section->{ name, "slug": slug.current },
  hero { ${imageFragment} },
  heroExternal { ${externalImageFragment} },
  heroPortrait { ${externalImageFragment} },
  "authors": authors[]->{ name, "slug": slug.current },
  "wordCount": length(pt::text(body)),
  "originalIssue": archiveMeta.originalIssue->{ title, "slug": slug.current, issueDate }
`

/**
 * Only published, non-retracted pieces are ever listed.
 *
 * `coalesce(retracted, false) == false` rather than the obvious
 * `retracted != true`. In GROQ a comparison with null evaluates to null, and a
 * filter treats null as false - so `retracted != true` would silently hide
 * every article that predates the field, which is all of them. coalesce gives
 * the missing field a real value first, so the comparison is between two
 * booleans and behaves.
 */
const live = /* groq */ `_type == "article" && defined(slug.current) && publishedAt <= now() && coalesce(retracted, false) == false`

/* ------------------------------------------------------------------ *
 * Site chrome
 * ------------------------------------------------------------------ */

export const SITE_SETTINGS_QUERY = defineQuery(/* groq */ `
  *[_id == "siteSettings"][0]{
    title, tagline, description, scopeStatement, contactEmail,
    adsEnabled, enabledSlots,
    ${publisherFragment},
    socials[]{ platform, url }
  }
`)

export const NAV_SECTIONS_QUERY = defineQuery(/* groq */ `
  *[_type == "section"] | order(ordering asc){
    name, "slug": slug.current
  }
`)

/* ------------------------------------------------------------------ *
 * Homepage
 * ------------------------------------------------------------------ */

/**
 * The three portrait cards at the top. Relevant runs exactly three, at 396x520.
 *
 * Only articles an editor has explicitly featured appear here, and that is
 * deliberate on two counts.
 *
 * Editorially, the lead is a decision, not "whatever published last".
 *
 * Practically, a 3:4 crop is the most demanding shape on the page and the
 * 2012-14 archive photographs cannot fill it. They are landscape and about
 * 560x420, so cropping to 3:4 leaves roughly 314x419 of real pixels against a
 * slot that renders near 360x480 - an upscale of about 1.8x, and it looks it.
 * Archive pieces belong in the 5:4 and 3:2 shapes, which are close to their
 * native ratio and need no upscaling at all.
 *
 * A piece with no hero image is excluded outright. The overlay card sets its
 * headline over a photograph; with nothing behind it you get a black rectangle
 * where the lead story should be. Everywhere else on the site a missing image
 * degrades gracefully - here it is the whole component.
 */
export const HOME_HERO_QUERY = defineQuery(/* groq */ `
  *[${live} && featured in ["hero", "featured"] && (defined(hero.asset) || defined(heroExternal.url))]
  | order(select(featured == "hero" => 0, 1) asc, publishedAt desc)[0...3]{
    ${cardFragment},
    interviewMeta { subject, country, isCoverStory }
  }
`)

/** The five-across compact row under the hero. Newest first, featured or not. */
export const HOME_COMPACT_QUERY = defineQuery(/* groq */ `
  *[${live} && kind != "brief"] | order(publishedAt desc)[0...5]{
    ${cardFragment}
  }
`)

export const HOME_TALENT_SEARCH_QUERY = defineQuery(/* groq */ `
  *[${live} && kind == "interview" && interviewMeta.isCoverStory == "talentSearch"]
  | order(publishedAt desc)[0...3]{ ${cardFragment} }
`)

/**
 * Briefs are excluded here on purpose.
 *
 * This rail is ordered by publishedAt alone. The daily stream runs five posts a
 * week; left in, it fills all five slots within a week and the features never
 * appear on the homepage again. Filtered on `kind` rather than on the section
 * slug, because the kind is the thing we actually mean and it keeps working if
 * the section is ever renamed. Briefs get their own rail below.
 */
export const HOME_LATEST_QUERY = defineQuery(/* groq */ `
  *[${live} && featured != "hero" && kind != "brief"] | order(publishedAt desc)[0...5]{ ${cardFragment} }
`)

/**
 * The daily stream, as a compact strip.
 *
 * Headline-led and deliberately small: it should read as a ticker beside the
 * features, not compete with them. The first tag doubles as the franchise
 * label on the card (WITNESS, FINDINGS, THEN & NOW, REMEMBER WHEN).
 */
export const HOME_BRIEFS_QUERY = defineQuery(/* groq */ `
  *[${live} && kind == "brief"] | order(publishedAt desc)[0...6]{
    ${cardFragment},
    "franchise": tags[0]->{ name, "slug": slug.current }
  }
`)

/**
 * Every section block in one round trip.
 *
 * Six separate queries would be six network calls for a page that is mostly
 * section blocks. Each returns one feature card plus three standard ones.
 */
export const HOME_SECTIONS_QUERY = defineQuery(/* groq */ `
  *[_type == "section"] | order(ordering asc){
    name,
    "slug": slug.current,
    description,
    "articles": *[${live} && section._ref == ^._id] | order(publishedAt desc)[0...5]{
      ${cardFragment}
    }
  }
`)

/** The long tail at the foot of the homepage. */
export const HOME_TAIL_QUERY = defineQuery(/* groq */ `
  *[${live} && kind != "brief"] | order(publishedAt desc)[8...28]{ ${cardFragment} }
`)

/** Rail module. Most-read is not measurable yet, so this is most-recent. */
/**
 * The floating reel in the corner of every page. Eleven rather than ten so that
 * on an article page, where the story being read is dropped from the loop, the
 * reader still gets ten. Briefs are left out: most have no picture.
 */
export const FLOATING_REEL_QUERY = defineQuery(/* groq */ `
  *[${live} && kind != "brief" && (defined(hero.asset) || defined(heroExternal.url))]
  | order(publishedAt desc)[0...11]{ ${cardFragment} }
`)

export const HOME_RAIL_QUERY = defineQuery(/* groq */ `
  *[${live} && kind != "brief"] | order(publishedAt desc)[0...6]{ ${cardFragment} }
`)

export const HOME_SECTION_FEATURE_QUERY = defineQuery(/* groq */ `
  *[${live} && section->slug.current == $section] | order(publishedAt desc)[0]{ ${cardFragment} }
`)

export const HOME_ARCHIVE_STRIP_QUERY = defineQuery(/* groq */ `
  *[_type == "archiveIssue"] | order(issueDate desc)[0...6]{
    _id, title, "slug": slug.current, issueDate,
    coverImage { ${imageFragment} }
  }
`)

/* ------------------------------------------------------------------ *
 * Search
 * ------------------------------------------------------------------ */

/**
 * Blueprint section 7 puts search on Sanity GROQ and calls it adequate under
 * ~500 articles. That is the right call: no index to maintain, no extra
 * service, and nothing to go stale.
 *
 * `match` is a full-text operator, so it hits the tokenised index rather than
 * scanning strings. The $q parameter arrives with a trailing wildcard from the
 * page, which makes it prefix-match as you would expect from a search box.
 *
 * Body text is searched through pt::text(), which flattens Portable Text to a
 * plain string. That part is not index-backed, so it is the slow half - fine
 * at this scale, and the thing to watch if the archive ever gets large.
 *
 * One constraint worth knowing, because it fails at runtime rather than at
 * build: score() will not take a dereference. `tags[]->name match $q` is fine
 * in the filter and throws "score() function received unexpected expression"
 * inside score(). So matches on tags, authors and section still FIND a piece,
 * they just do not contribute to its ranking. Only direct fields are scored.
 */
export const SEARCH_QUERY = defineQuery(/* groq */ `
  *[${live} && (
    title match $q ||
    deck match $q ||
    pt::text(body) match $q ||
    section->name match $q ||
    tags[]->name match $q ||
    authors[]->name match $q
  )] | score(
    boost(title match $q, 4),
    boost(deck match $q, 2),
    pt::text(body) match $q
  ) | order(_score desc, publishedAt desc)[0...40]{
    ${cardFragment},
    _score
  }
`)

export const SEARCH_COUNT_QUERY = defineQuery(/* groq */ `
  count(*[${live} && (
    title match $q ||
    deck match $q ||
    pt::text(body) match $q ||
    section->name match $q ||
    tags[]->name match $q ||
    authors[]->name match $q
  )])
`)

/** Tags actually in use, grouped by section. Drives the header dropdowns. */
export const SECTION_TAGS_QUERY = defineQuery(/* groq */ `
  *[_type == "section"] | order(ordering asc){
    name,
    "slug": slug.current,
    "tags": array::unique(
      *[${live} && section._ref == ^._id].tags[]->{ name, "slug": slug.current }
    )[0...6]
  }
`)

/* ------------------------------------------------------------------ *
 * Sections, tags, authors
 * ------------------------------------------------------------------ */

export const SECTION_QUERY = defineQuery(/* groq */ `
  *[_type == "section" && slug.current == $slug][0]{
    name, "slug": slug.current, description
  }
`)

export const SECTION_ARTICLES_QUERY = defineQuery(/* groq */ `
  *[${live} && section->slug.current == $slug] | order(publishedAt desc)[0...30]{
    ${cardFragment},
    "franchise": tags[0]->{ name, "slug": slug.current }
  }
`)

export const SECTION_SLUGS_QUERY = defineQuery(/* groq */ `
  *[_type == "section" && defined(slug.current)]{ "slug": slug.current }
`)

/**
 * Every section with its scope line and how much is in it. Feeds /llms.txt,
 * which exists to tell a language model what this publication covers without
 * making it crawl ten index pages to find out.
 */
export const SECTION_INDEX_QUERY = defineQuery(/* groq */ `
  *[_type == "section" && defined(slug.current)] | order(ordering asc){
    name, "slug": slug.current, description,
    "articleCount": count(*[${live} && section._ref == ^._id])
  }
`)

/**
 * `articleCount` rides along here rather than in a query of its own: the tag
 * page needs it only to decide noindex, and a second request per tag meant
 * ~112 extra uncached round-trips during prerender, which timed the build out.
 * Same shape as SECTIONS_INDEX_QUERY. The floor lives in the tag page and in
 * SITEMAP_QUERY - change those together.
 */
export const TAG_QUERY = defineQuery(/* groq */ `
  *[_type == "tag" && slug.current == $slug][0]{
    name, "slug": slug.current, description,
    "articleCount": count(*[${live} && $slug in tags[]->slug.current])
  }
`)

export const TAG_ARTICLES_QUERY = defineQuery(/* groq */ `
  *[${live} && $slug in tags[]->slug.current] | order(publishedAt desc)[0...50]{
    ${cardFragment}
  }
`)

export const TAG_SLUGS_QUERY = defineQuery(/* groq */ `
  *[_type == "tag" && defined(slug.current)]{ "slug": slug.current }
`)

export const AUTHOR_QUERY = defineQuery(/* groq */ `
  *[_type == "author" && slug.current == $slug][0]{
    name, "slug": slug.current, bio, role, institution, country, isStaff, died,
    photo { ${imageFragment} },
    socials[]{ platform, url }
  }
`)

export const AUTHOR_ARTICLES_QUERY = defineQuery(/* groq */ `
  *[${live} && $slug in authors[]->slug.current] | order(publishedAt desc)[0...50]{
    ${cardFragment}
  }
`)

export const AUTHOR_SLUGS_QUERY = defineQuery(/* groq */ `
  *[_type == "author" && defined(slug.current)]{ "slug": slug.current }
`)

/**
 * Everyone with a byline, for /contributors.
 *
 * Only people with at least one live article: a contributor document can exist
 * before its first piece is published (or after its only piece is retracted),
 * and a name that links to "Nothing published yet" is not a contributor yet.
 * Ordering is done in the page, not here, because the alphabet has to ignore
 * honorifics - GROQ would file "Dr. George Powell" under D.
 */
export const CONTRIBUTORS_QUERY = defineQuery(/* groq */ `
  *[_type == "author" && defined(slug.current)]{
    _id, name, "slug": slug.current, role, country, died,
    photo { ${imageFragment} },
    "articleCount": count(*[${live} && references(^._id)])
  }[articleCount > 0]
`)

/* ------------------------------------------------------------------ *
 * Article
 * ------------------------------------------------------------------ */

export const ARTICLE_QUERY = defineQuery(/* groq */ `
  *[${live} && slug.current == $slug && section->slug.current == $section][0]{
    _id,
    title,
    "slug": slug.current,
    deck,
    kind,
    publishedAt,
    sponsorTier,
    "section": section->{ name, "slug": slug.current },
    heroLayout,
    hero { ${imageFragment} },
    heroExternal { ${externalImageFragment} },
    body[]{
      ...,
      _type == "image" => { ${imageFragment} },
      _type == "externalImage" => { ${externalImageFragment} },
      markDefs[]{ ... }
    },
    "authors": authors[]->{
      name, "slug": slug.current, bio, role, institution, died,
      photo { ${imageFragment} }
    },
    endCards[]{
      _key, _type,
      _type == "spotifyCard" => { url, label, compact },
      _type == "youtubeCard" => { channelName, url, blurb, cta, avatar { ${externalImageFragment} } },
      _type == "bookCard" => {
        title, author, blurb,
        cover { ${externalImageFragment} },
        links[]{ _key, label, url, affiliate }
      },
      _type == "linkCard" => { title, url, blurb, cta, affiliate, image { ${externalImageFragment} } }
    },
    "sponsor": sponsor->{ name, url, logo { ${imageFragment} } },
    interviewMeta {
      subject, subjectBio, country, isCoverStory, pullQuotes,
      subjectPhoto { ${imageFragment} }
    },
    reviewMeta { workTitle, creator, workType, rating, year },
    sensitiveTopic,
    screenMeta {
      workTitle, workType, releaseDate, advisoryNote, trailerUrl, trailerLabel, trailerAsHero,
      availability[]{ _key, region, platform, languages, releaseDate },
      contentAdvisory { language, violence, sexualContent, themes }
    },
    archiveMeta {
      originalPage, republishedAt, rewrittenAt, editNote,
      originalIssue->{ title, "slug": slug.current, issueDate }
    },
    "onlineIssue": onlineIssue->{ volume, issueNumber, issueDate, "slug": slug.current },
    "tags": tags[]->{ name, "slug": slug.current },
    "related": relatedArticles[]->{ ${cardFragment} },
    "wordCount": length(pt::text(body)),
    seo { title, description, noIndex, ogImage { ${imageFragment} } }
  }
`)

export const ARTICLE_SEO_QUERY = defineQuery(/* groq */ `
  *[${live} && slug.current == $slug && section->slug.current == $section][0]{
    title, deck, publishedAt,
    "authors": authors[]->{ name },
    hero { asset->{ url } },
    heroExternal { url },
    seo { title, description, noIndex, ogImage { asset->{ url } } }
  }
`)

export const ARTICLE_PATHS_QUERY = defineQuery(/* groq */ `
  *[${live} && defined(section->slug.current)]{
    "slug": slug.current,
    "section": section->slug.current
  }
`)

/** The article page's sidebar list. Newest first, excluding the piece on screen. */
export const ARTICLE_SIDEBAR_QUERY = defineQuery(/* groq */ `
  *[${live} && _id != $id] | order(publishedAt desc)[0...5]{ ${cardFragment} }
`)

/** Fills the "read next" list when an editor has not chosen related pieces. */
export const ARTICLE_FALLBACK_RELATED_QUERY = defineQuery(/* groq */ `
  *[${live} && _id != $id && section->slug.current == $section]
  | order(publishedAt desc)[0...3]{ ${cardFragment} }
`)

/* ------------------------------------------------------------------ *
 * Interviews, Talent Search, Archive
 * ------------------------------------------------------------------ */

export const COVER_STORIES_QUERY = defineQuery(/* groq */ `
  *[${live} && kind == "interview" && interviewMeta.isCoverStory == "cover"]
  | order(publishedAt desc)[0...50]{
    ${cardFragment},
    interviewMeta { subject, subjectBio, country }
  }
`)

export const TALENT_SEARCH_QUERY = defineQuery(/* groq */ `
  *[${live} && kind == "interview" && interviewMeta.isCoverStory == "talentSearch"]
  | order(publishedAt desc)[0...50]{
    ${cardFragment},
    interviewMeta { subject, subjectBio, country }
  }
`)

/* ------------------------------------------------------------------ *
 * Editorial board
 * ------------------------------------------------------------------ */

/**
 * Every field here is one ISSN India asks for by name, so none of them is
 * optional in practice even though the schema allows a blank.
 */
export const EDITORIAL_BOARD_QUERY = defineQuery(/* groq */ `
  *[_id == "siteSettings"][0]{
    title,
    ${publisherFragment},
    editorialBoard[]{
      _key,
      role,
      "person": person->{
        name, "slug": slug.current, designation, institution,
        institutionAddress, institutionalEmail, profileUrl, country
      }
    }
  }
`)

/* ------------------------------------------------------------------ *
 * Online issues
 * ------------------------------------------------------------------ */

/**
 * Article membership lives on the article, so an issue's contents are found by
 * looking back at what points here rather than by reading a list on the issue.
 * That way moving a piece between issues is one edit in one place, and an
 * issue can never list something that has since been retracted.
 */
export const ONLINE_ISSUES_QUERY = defineQuery(/* groq */ `
  *[_type == "onlineIssue"] | order(volume desc, issueNumber desc){
    _id, volume, issueNumber, issueDate, summary, "slug": slug.current,
    coverImage { ${imageFragment} },
    "articleCount": count(*[${live} && onlineIssue._ref == ^._id])
  }
`)

export const ONLINE_ISSUE_QUERY = defineQuery(/* groq */ `
  *[_type == "onlineIssue" && slug.current == $slug][0]{
    _id, volume, issueNumber, issueDate, summary, "slug": slug.current,
    coverImage { ${imageFragment} },
    "articles": *[${live} && onlineIssue._ref == ^._id] | order(publishedAt asc){
      ${cardFragment}
    }
  }
`)

export const ONLINE_ISSUE_SLUGS_QUERY = defineQuery(/* groq */ `
  *[_type == "onlineIssue" && defined(slug.current)]{ "slug": slug.current }
`)

export const ARCHIVE_ISSUES_QUERY = defineQuery(/* groq */ `
  *[_type == "archiveIssue"] | order(issueDate desc){
    _id, title, "slug": slug.current, issueDate, issueNumber, pageCount,
    coverImage { ${imageFragment} },
    "articleCount": count(tableOfContents[defined(article)])
  }
`)

export const ARCHIVE_ISSUE_QUERY = defineQuery(/* groq */ `
  *[_type == "archiveIssue" && slug.current == $slug][0]{
    _id, title, "slug": slug.current, issueDate, issueNumber, pageCount, pdfUrl, readerUrl, embedUrl,
    "pdfFile": pdfFile.asset->url,
    coverImage { ${imageFragment} },
    tableOfContents[]{
      _key, title, page, byline,
      "article": article->{
        title, "slug": slug.current,
        "section": section->{ name, "slug": slug.current }
      }
    }
  }
`)

/**
 * The issue either side of this one, for the prev/next links at the foot of an
 * archive issue page.
 *
 * Separate from ARCHIVE_ISSUE_QUERY rather than folded into it, because
 * changing that query's text invalidates its generated type and the page stops
 * building until typegen is run on a machine that can run it. The result type
 * is declared by hand in the page until typegen next runs.
 */
export const ARCHIVE_NEIGHBOURS_QUERY = defineQuery(/* groq */ `
  *[_type == "archiveIssue" && slug.current == $slug][0]{
    "older": *[_type == "archiveIssue" && issueDate < ^.issueDate] | order(issueDate desc)[0]{
      title, "slug": slug.current, issueDate
    },
    "newer": *[_type == "archiveIssue" && issueDate > ^.issueDate] | order(issueDate asc)[0]{
      title, "slug": slug.current, issueDate
    }
  }
`)

export const ARCHIVE_SLUGS_QUERY = defineQuery(/* groq */ `
  *[_type == "archiveIssue" && defined(slug.current)]{ "slug": slug.current }
`)

/* ------------------------------------------------------------------ *
 * Advertising
 * ------------------------------------------------------------------ */

/**
 * Bookings live in a slot today.
 *
 * Ordered so a paying advertiser always outranks one of our own promotions.
 * Both can legitimately be booked into the same slot at the same time: the
 * house ad is what fills the space the rest of the year, and it should step
 * aside the moment somebody pays for the position rather than competing with
 * them for it by document order, which is what happened before.
 *
 * SECTION TARGETING
 *
 * A booking with no `sections` runs wherever its slot renders, which is how
 * every booking behaved before the field existed — so the absent and empty
 * cases both have to keep matching, or adding the field would silently unbook
 * the whole inventory.
 *
 * Articles pass their own section, and a section index passes the section it
 * lists — /culture is as much "culture" as an article inside it, and a booking
 * narrowed to culture wants both.
 *
 * `$section` is null on the pages that belong to no section at all: the
 * homepage, /interviews, /talent-search. There, only untargeted bookings match.
 * That is the intended reading — a booking narrowed to "culture" has said
 * nothing about whether it wants the homepage, and running it there anyway
 * would defeat the narrowing.
 */
export const ACTIVE_ADS_QUERY = defineQuery(/* groq */ `
  *[_type == "advertiser" && $slot in slots && activeFrom <= $today && activeTo >= $today
    && (!defined(sections) || count(sections) == 0 || $section in sections)]
  | order(select(tier == "house" => 1, 0) asc, activeFrom desc){
    _id, name, url, tier, embedCode, embedHeight,
    creative { ${imageFragment} }
  }
`)

/* ------------------------------------------------------------------ *
 * Feeds and sitemap
 * ------------------------------------------------------------------ */

/**
 * RSS. Carries the lead picture and the full body as well as the deck:
 * Flipboard will not list a feed that is excerpts only, and Pinterest's RSS
 * auto-publish has nothing to pin from an item without an image. The result
 * type is declared by hand in src/app/rss.xml/route.ts until typegen is next
 * run.
 *
 * Thirty items, not forty: each one now carries its whole body, and the feed is
 * fetched fresh on every poll. Thirty rather than twenty because Flipboard's
 * own guidance asks for at least 30 items before it will take a feed.
 */
export const FEED_QUERY = defineQuery(/* groq */ `
  *[${live}] | order(publishedAt desc)[0...30]{
    title, "slug": slug.current, deck, publishedAt, sponsorTier,
    "section": section->{ name, "slug": slug.current },
    "authors": authors[]->{ name },
    hero { ${imageFragment} },
    heroExternal { ${externalImageFragment} },
    seo { ogImage { ${imageFragment} } },
    body[]{
      ...,
      _type == "image" => { ${imageFragment} },
      _type == "externalImage" => { ${externalImageFragment} },
      markDefs[]{ ... }
    }
  }
`)

/**
 * One section's feed, for /[section]/rss.xml.
 *
 * Same shape as FEED_QUERY. Pinterest pins a feed into a single board and
 * Flipboard pipes one into a single Magazine, so a feed per section is what
 * lets either of them carry the magazine's sections rather than one heap.
 * The result type is declared by hand in src/lib/rss-feed.ts until typegen
 * is next run.
 */
export const SECTION_FEED_QUERY = defineQuery(/* groq */ `
  *[${live} && section->slug.current == $section] | order(publishedAt desc)[0...30]{
    title, "slug": slug.current, deck, publishedAt, sponsorTier,
    "section": section->{ name, "slug": slug.current },
    "authors": authors[]->{ name },
    hero { ${imageFragment} },
    heroExternal { ${externalImageFragment} },
    seo { ogImage { ${imageFragment} } },
    body[]{
      ...,
      _type == "image" => { ${imageFragment} },
      _type == "externalImage" => { ${externalImageFragment} },
      markDefs[]{ ... }
    }
  }
`)

/**
 * Google News sitemap. Google only reads entries from the last two days, so
 * the window is passed in as $since rather than listing the whole back
 * catalogue. See src/app/news-sitemap.xml/route.ts.
 */
export const NEWS_SITEMAP_QUERY = defineQuery(/* groq */ `
  *[${live} && seo.noIndex != true && publishedAt > $since && defined(section->slug.current)
    && !(pageRole in ["pillar", "cluster"])]
  | order(publishedAt desc)[0...1000]{
    title, "slug": slug.current, "section": section->slug.current, publishedAt, pageRole
  }
`)

/**
 * Fields added to the article after ARTICLE_QUERY's type was generated:
 * dateModified for structured data, the sources list and the Find them block.
 * Kept as its own small query so ARTICLE_QUERY's text - and therefore its
 * generated type - is untouched. Fold it back in whenever typegen is next run.
 */
export const ARTICLE_EXTRAS_QUERY = defineQuery(/* groq */ `
  *[_id == $id][0]{
    _updatedAt,
    contentUpdatedAt,
    licence,
    pageRole,
    sources[]{ _key, title, publisher, url },
    findThem {
      name, note, paid, website, tickets, appAndroid, appIos,
      instagram, facebook, x, youtube, whatsapp
    }
  }
`)

/**
 * Tags are filtered by how many articles point at them.
 *
 * A tag holding one or two pieces is a thin page: it duplicates what the
 * section index already shows and gives Google nothing it cannot get there.
 * 120 of the 256 URLs in this file were tag pages, most of them under three
 * articles, and 131 pages were sitting in "Discovered — currently not indexed"
 * behind them. Three is the floor at which a tag page is worth a crawl.
 *
 * The threshold is duplicated in src/app/tags/[tag]/page.tsx, which noindexes
 * the same pages so the ones already in the index drop back out. Change both.
 */
/**
 * Everything /api/indexnow needs about an article, by slug.
 *
 * Read back after the Sanity webhook fires, because that webhook's projection
 * carries only a handful of fields and changing it means editing the webhook
 * by hand in sanity.io/manage - a step that would be silently skipped.
 *
 * Serves both jobs that route does. The push needs the headline, deck and
 * image; the IndexNow ping needs contentUpdatedAt to tell a human revision
 * from an automated edit (see pingPlan in lib/indexnow.ts). One read, because
 * both decisions are about the same article at the same moment.
 *
 * Not a defineQuery: its result is cast at the call site, and leaving it out
 * of the generated types keeps this file's other query types from going stale
 * the next time someone edits it without running typegen.
 */
export const WEBHOOK_ARTICLE_QUERY = /* groq */ `
  *[_type == "article" && slug.current == $slug && section->slug.current == $section][0]{
    _id,
    "slug": slug.current,
    "section": section->slug.current,
    title,
    deck,
    publishedAt,
    contentUpdatedAt,
    "noIndex": seo.noIndex,
    retracted,
    "image": coalesce(heroExternal.url, hero.asset->url)
  }
`

/**
 * Cards for a list of article ids, used by the GA4-ranked "Most read" rail.
 *
 * Returns them in whatever order Sanity likes; the caller re-sorts to the
 * ranking it asked for. Not a defineQuery for the same reason as
 * WEBHOOK_ARTICLE_QUERY: its result is cast at the call site, so leaving it out
 * of typegen keeps the other queries' generated types from going stale when
 * someone edits this one without re-running it.
 */
export const CARDS_BY_IDS_QUERY = /* groq */ `
  *[${live} && _id in $ids]{ ${cardFragment} }
`

/**
 * What a country pillar or cluster page needs beyond the article itself.
 *
 * The review fields, the country's sourced figures, the page it sits under,
 * the cluster pages beneath it and the reporting that belongs to it. Returns
 * nulls for an ordinary article, which is how the page tells the two apart.
 *
 * Not a defineQuery, for the same reason as WEBHOOK_ARTICLE_QUERY: the result is
 * cast to PillarData at the call site, so adding the pillar fields did not
 * make every other generated query type stale.
 *
 * Reports are matched on country, and on a cluster page also on topic, so a
 * Catholic cluster lists Catholic reporting and the pillar lists all of it.
 */
export const PILLAR_QUERY = /* groq */ `
  *[_id == $id][0]{
    pageRole,
    clusterTopic,
    lastReviewedAt,
    nextReviewDue,
    "changeLog": changeLog[]{ _key, date, note } | order(date desc),
    "country": countries[0]->{
      _id,
      name,
      facts[]{ _key, label, value, year, basis, sourceName, sourceUrl, checkedOn, atAGlance, note }
    },
    "parent": parentPage->{ _id, title, "slug": slug.current, "section": section->slug.current },
    "pillar": select(
      pageRole == "cluster" => *[${live} && pageRole == "pillar" && ^.countries[0]._ref in countries[]._ref][0]{
        _id, title, "slug": slug.current, "section": section->slug.current
      }
    ),
    "clusters": select(
      pageRole == "pillar" => *[${live} && pageRole == "cluster" && ^.countries[0]._ref in countries[]._ref]
        | order(title asc){ _id, title, clusterTopic, "slug": slug.current, "section": section->slug.current }
    ),
    "reports": select(
      pageRole == "pillar" => *[${live} && !(pageRole in ["pillar", "cluster"]) && ^.countries[0]._ref in countries[]._ref]
        | order(publishedAt desc)[0...6]{ ${cardFragment} },
      pageRole == "cluster" => *[${live} && !(pageRole in ["pillar", "cluster"]) && ^.countries[0]._ref in countries[]._ref && clusterTopic == ^.clusterTopic]
        | order(publishedAt desc)[0...6]{ ${cardFragment} }
    )
  }
`

/**
 * The guides index at /guides.
 *
 * The whole reference tree in one query: country pillars, the city clusters
 * filed under each, and the reports filed under each city. The edge between
 * levels is `parentPage`, not country, because the hierarchy is an editorial
 * decision rather than a geographic one - a report can sit under a city
 * without the city being the only thing it is about.
 *
 * `looseClusters` catches a cluster published without a parent. It should
 * normally be empty; it is here so a page is never silently dropped from the
 * index because someone forgot a field.
 *
 * Not a defineQuery: the nested subqueries give it a large structural type
 * that typegen would key to this exact query text, so it is cast by hand at
 * the call site and the page builds either side of `npm run typegen`.
 */
export const GUIDES_QUERY = /* groq */ `{
  "pillars": *[${live} && pageRole == "pillar"] | order(title asc){
    _id, title, "slug": slug.current, "section": section->slug.current, deck,
    "country": countries[0]->name,
    "clusters": *[${live} && pageRole == "cluster" && parentPage._ref == ^._id] | order(title asc){
      _id, title, "slug": slug.current, "section": section->slug.current, deck,
      "reports": *[${live} && parentPage._ref == ^._id] | order(publishedAt desc){
        _id, title, "slug": slug.current, "section": section->slug.current, publishedAt
      }
    },
    "direct": *[${live} && parentPage._ref == ^._id && pageRole != "cluster"] | order(publishedAt desc){
      _id, title, "slug": slug.current, "section": section->slug.current, publishedAt
    }
  },
  "looseClusters": *[${live} && pageRole == "cluster" && !defined(parentPage)] | order(title asc){
    _id, title, "slug": slug.current, "section": section->slug.current, deck
  }
}`

/**
 * Which headline face the Studio has chosen. Read by the root layout.
 *
 * Its own tiny query so the layout does not pull the whole settings document
 * on every page for one string. Not a defineQuery: the result is a plain
 * string, cast at the call site.
 */
export const DISPLAY_FONT_QUERY = /* groq */ `*[_id == "siteSettings"][0].displayFont`

export const SITEMAP_QUERY = defineQuery(/* groq */ `{
  "articles": *[${live} && seo.noIndex != true]{
    "slug": slug.current, "section": section->slug.current, _updatedAt,
    contentUpdatedAt, publishedAt
  },
  "sections": *[_type == "section" && defined(slug.current)]{ "slug": slug.current, _updatedAt },
  "tags": *[_type == "tag" && defined(slug.current)
    && count(*[${live} && references(^._id)]) >= 3]{ "slug": slug.current, _updatedAt },
  "authors": *[_type == "author" && defined(slug.current)]{ "slug": slug.current, _updatedAt },
  "issues": *[_type == "archiveIssue" && defined(slug.current)]{ "slug": slug.current, _updatedAt },
  "onlineIssues": *[_type == "onlineIssue" && defined(slug.current)]{ "slug": slug.current, _updatedAt }
}`)

/* ------------------------------------------------------------------ *
 * About page
 * ------------------------------------------------------------------ */

export const ABOUT_QUERY = defineQuery(/* groq */ `
  *[_id == "siteSettings"][0]{
    title, tagline, mission, scopeStatement, contactEmail,
    doctrinalStatement,
    ${publisherFragment},
    masthead[]{
      role,
      "person": person->{ name, "slug": slug.current, role, bio, photo { ${imageFragment} } }
    }
  }
`)

export const POLICY_QUERY = defineQuery(/* groq */ `
  *[_id == "siteSettings"][0]{
    correctionsPolicy, privacyPolicy, contactEmail, scopeStatement,
    grievanceOfficer { name, email, address }
  }
`)

/* ------------------------------------------------------------------ *
 * 5Talents Rewind - the weekly show and its podcast feed
 * ------------------------------------------------------------------ */

/**
 * An episode is public once its publishedAt has passed, exactly like an
 * article. The show id is fixed - see studio/schemaTypes/podcast.ts.
 */
const liveEpisode = /* groq */ `_type == "podcastEpisode" && defined(slug.current) && publishedAt <= now() && show._ref == "podcast-rewind"`

const episodeCardFragment = /* groq */ `
  _id,
  number,
  title,
  "slug": slug.current,
  publishedAt,
  summary,
  youtubeUrl,
  cover { ${externalImageFragment} },
  audio { url, bytes, duration }
`

/**
 * A chapter's article, only while it is live.
 *
 * A plain `article->` would still return a piece after it was retracted, and
 * the episode page would go on linking to a page that now 404s. Filtering by
 * id inside the live set drops it instead.
 */
const chapterFragment = /* groq */ `
  _key,
  start,
  title,
  "article": *[${live} && _id == ^.article._ref][0]{
    title, "slug": slug.current, "section": section->slug.current, deck
  }
`

const showFragment = /* groq */ `
  title, tagline, description, language, ownerEmail,
  cover { ${externalImageFragment} },
  links { youtube, spotify, apple, amazon }
`

export const REWIND_SHOW_QUERY = defineQuery(/* groq */ `
  *[_id == "podcast-rewind"][0]{ ${showFragment} }
`)

export const REWIND_EPISODES_QUERY = defineQuery(/* groq */ `
  *[${liveEpisode}] | order(number desc){ ${episodeCardFragment} }
`)

/** The homepage block: the newest episode only. */
export const REWIND_LATEST_QUERY = defineQuery(/* groq */ `
  *[${liveEpisode}] | order(number desc)[0]{ ${episodeCardFragment} }
`)

export const REWIND_EPISODE_QUERY = defineQuery(/* groq */ `
  *[${liveEpisode} && slug.current == $slug][0]{
    ${episodeCardFragment},
    chapters[]{ ${chapterFragment} },
    shorts,
    transcript,
    credits,
    "prev": *[${liveEpisode} && number < ^.number] | order(number desc)[0]{ number, title, "slug": slug.current },
    "next": *[${liveEpisode} && number > ^.number] | order(number asc)[0]{ number, title, "slug": slug.current }
  }
`)

export const REWIND_EPISODE_SLUGS_QUERY = defineQuery(/* groq */ `
  *[${liveEpisode}]{ "slug": slug.current }
`)

/** Everything the podcast feed needs, in one request. */
export const REWIND_FEED_QUERY = defineQuery(/* groq */ `{
  "show": *[_id == "podcast-rewind"][0]{ ${showFragment} },
  "episodes": *[${liveEpisode} && defined(audio.url)] | order(number desc){
    ${episodeCardFragment},
    chapters[]{ ${chapterFragment} }
  }
}`)

/**
 * Episodes that covered this article, for the card at the foot of the piece.
 * The matching chapter comes with it, so the card can say where in the
 * episode the story starts.
 */
export const ARTICLE_REWIND_QUERY = defineQuery(/* groq */ `
  *[${liveEpisode} && $id in chapters[].article._ref] | order(number desc){
    _id, number, title, "slug": slug.current, youtubeUrl,
    "chapter": chapters[article._ref == $id][0]{ start, title }
  }
`)

/** Kept apart from SITEMAP_QUERY so the article sitemap's types are untouched. */
export const REWIND_SITEMAP_QUERY = defineQuery(/* groq */ `
  *[${liveEpisode}]{ "slug": slug.current, publishedAt }
`)
