import type { StructureResolver } from 'sanity/structure'
import { CogIcon } from '@sanity/icons/Cog'
import { DocumentTextIcon } from '@sanity/icons/DocumentText'
import { UserIcon } from '@sanity/icons/User'
import { TagIcon } from '@sanity/icons/Tag'
import { BookIcon } from '@sanity/icons/Book'
import { DocumentsIcon } from '@sanity/icons/Documents'
import { CaseIcon } from '@sanity/icons/Case'
import { BellIcon } from '@sanity/icons/Bell'
import { BarChartIcon } from '@sanity/icons/BarChart'
import { InboxIcon } from '@sanity/icons/Inbox'
import { MicrophoneIcon } from '@sanity/icons/Microphone'
import { PlayIcon } from '@sanity/icons/Play'
import { EarthGlobeIcon } from '@sanity/icons/EarthGlobe'
import { WarningOutlineIcon } from '@sanity/icons/WarningOutline'

/**
 * Studio navigation.
 *
 * Articles are grouped by `kind` rather than by document type, because the
 * content model uses one `article` type with a discriminator (blueprint s7).
 * Editors think in terms of "interviews" and "reviews"; the schema does not
 * need to.
 */
export const structure: StructureResolver = (S) =>
  S.list()
    .title('5Talents')
    .items([
      S.listItem()
        .title('Articles')
        .icon(DocumentTextIcon)
        .child(
          S.list()
            .title('Articles')
            .items([
              S.listItem()
                .title('All articles')
                .icon(DocumentTextIcon)
                .child(S.documentTypeList('article').title('All articles')),
              S.divider(),
              S.listItem()
                .title('Cover stories & interviews')
                .child(
                  S.documentList()
                    .title('Interviews')
                    .filter('_type == "article" && kind == "interview"')
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Features')
                .child(
                  S.documentList()
                    .title('Features')
                    .filter('_type == "article" && kind == "feature"'),
                ),
              S.listItem()
                .title('Reviews')
                .child(
                  S.documentList().title('Reviews').filter('_type == "article" && kind == "review"'),
                ),
              S.listItem()
                .title('Essays')
                .child(
                  S.documentList().title('Essays').filter('_type == "article" && kind == "essay"'),
                ),
              S.divider(),
              S.listItem()
                .title('Screen - film & series')
                .child(
                  S.documentList()
                    .title('Screen - film & series')
                    .filter('_type == "article" && section._ref == "section-screen"')
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Current - daily briefs')
                .child(
                  S.documentList()
                    .title('Current - daily briefs')
                    .filter('_type == "article" && kind == "brief" && section._ref != "section-screen"')
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
              S.divider(),
              S.listItem()
                .title('From the archive')
                .child(
                  S.documentList()
                    .title('Republished from the print archive')
                    .filter('_type == "article" && defined(archiveMeta.originalIssue)'),
                ),
              S.listItem()
                .title('Not in an issue yet')
                .child(
                  S.documentList()
                    .title('No online issue set - fix before the ISSN application')
                    .filter('_type == "article" && !defined(onlineIssue) && kind != "brief"'),
                ),
              S.listItem()
                .title('CC BY-ND articles')
                .child(
                  S.documentList()
                    .title('Licensed CC BY-ND 4.0 - anyone may republish these')
                    .filter('_type == "article" && licence == "cc-by-nd"')
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
              S.listItem()
                .title('Sponsored & supplied')
                .child(
                  S.documentList()
                    .title('Anything carrying a disclosure label')
                    .filter('_type == "article" && defined(sponsorTier) && sponsorTier != "none"'),
                ),
            ]),
        ),
      // Country pillars. One folder per country: its fact sheet (the country
      // document), its pillar page, its cluster pages and the reports under
      // them. Everything here is an ordinary article filtered by pageRole and
      // country, so nothing is stored twice.
      S.listItem()
        .title('Country pillars')
        .icon(EarthGlobeIcon)
        .child(
          S.list()
            .title('Country pillars')
            .items([
              S.listItem()
                .title('Countries')
                .icon(EarthGlobeIcon)
                .child(
                  S.documentTypeList('country')
                    .title('Countries')
                    .defaultOrdering([{ field: 'name', direction: 'asc' }])
                    .child((countryId) =>
                      S.list()
                        .title('Country')
                        .items([
                          S.listItem()
                            .title('Fact sheet')
                            .icon(EarthGlobeIcon)
                            .child(S.document().schemaType('country').documentId(countryId)),
                          S.listItem()
                            .title('Pillar page')
                            .child(
                              S.documentList()
                                .title('Pillar page')
                                .filter('_type == "article" && pageRole == "pillar" && $countryId in countries[]._ref')
                                .params({ countryId }),
                            ),
                          S.listItem()
                            .title('Cluster pages')
                            .child(
                              S.documentList()
                                .title('Cluster pages')
                                .filter('_type == "article" && pageRole == "cluster" && $countryId in countries[]._ref')
                                .params({ countryId }),
                            ),
                          S.listItem()
                            .title('Events and news')
                            .child(
                              S.documentList()
                                .title('Events and news')
                                .filter(
                                  '_type == "article" && !(pageRole in ["pillar", "cluster"]) && $countryId in countries[]._ref',
                                )
                                .params({ countryId })
                                .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                            ),
                        ]),
                    ),
                ),
              S.divider(),
              S.listItem()
                .title('All pillar pages')
                .child(
                  S.documentList().title('All pillar pages').filter('_type == "article" && pageRole == "pillar"'),
                ),
              S.listItem()
                .title('All cluster pages')
                .child(
                  S.documentList().title('All cluster pages').filter('_type == "article" && pageRole == "cluster"'),
                ),
              S.listItem()
                .title('Needs review')
                .icon(WarningOutlineIcon)
                .child(
                  S.documentList()
                    .title('Pillar and cluster pages past their review date')
                    .filter(
                      '_type == "article" && pageRole in ["pillar", "cluster"] && (!defined(nextReviewDue) || nextReviewDue <= now())',
                    ),
                ),
              S.listItem()
                .title('No country set')
                .child(
                  S.documentList()
                    .title('Current reporting with no country - tag these')
                    .filter(
                      '_type == "article" && !defined(archiveMeta.originalIssue) && count(countries) == 0 || _type == "article" && !defined(archiveMeta.originalIssue) && !defined(countries)',
                    )
                    .defaultOrdering([{ field: 'publishedAt', direction: 'desc' }]),
                ),
            ]),
        ),
      S.divider(),
      S.documentTypeListItem('author').title('Contributors').icon(UserIcon),
      S.documentTypeListItem('section').title('Sections').icon(TagIcon),
      S.documentTypeListItem('tag').title('Tags').icon(TagIcon),
      S.documentTypeListItem('onlineIssue').title('Online issues').icon(DocumentsIcon),
      S.documentTypeListItem('archiveIssue').title('Print archive 2012-17').icon(BookIcon),
      S.documentTypeListItem('advertiser').title('Advertisers').icon(CaseIcon),
      S.divider(),
      // 5Talents Rewind. Episodes newest first; the show itself is one
      // document with a fixed id, opened directly like Site settings.
      S.listItem()
        .title('Rewind episodes')
        .icon(PlayIcon)
        .child(
          S.documentTypeList('podcastEpisode')
            .title('5Talents Rewind episodes')
            .defaultOrdering([{ field: 'number', direction: 'desc' }]),
        ),
      S.listItem()
        .title('Rewind show settings')
        .icon(MicrophoneIcon)
        .child(S.document().schemaType('podcastShow').documentId('podcast-rewind')),
      S.divider(),
      // Push notifications. Read-only: the site writes these after a send, and
      // the authoritative log is in Supabase. Here to be looked at.
      S.listItem()
        .title('Push notifications')
        .icon(BellIcon)
        .child(
          S.list()
            .title('Push notifications')
            .items([
              S.listItem()
                .title('Subscribers')
                .icon(BarChartIcon)
                .child(S.document().schemaType('pushStats').documentId('push-stats')),
              S.listItem()
                .title('Sent')
                .icon(BellIcon)
                .child(
                  S.documentTypeList('pushSend')
                    .title('Notifications sent')
                    .defaultOrdering([{ field: 'sentAt', direction: 'desc' }]),
                ),
            ]),
        ),
      S.divider(),
      S.listItem()
        // Explicit id: the submission notification email deep-links to
        // /structure/submissions;<docId>. An auto-derived id would change if
        // the title ever did, and the link would quietly 404.
        .id('submissions')
        .title('Submissions')
        .icon(InboxIcon)
        .child(
          S.documentList()
            .title('Pitches from the public form')
            .filter('_type == "submission"')
            .defaultOrdering([{ field: '_createdAt', direction: 'desc' }]),
        ),
      S.divider(),
      S.listItem()
        .title('Site settings')
        .icon(CogIcon)
        .child(S.document().schemaType('siteSettings').documentId('siteSettings')),
    ])
