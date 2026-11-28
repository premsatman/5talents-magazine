import { article } from './article'
import { author } from './author'
import { section } from './section'
import { tag } from './tag'
import { country } from './country'
import { archiveIssue } from './archiveIssue'
import { onlineIssue } from './onlineIssue'
import { advertiser } from './advertiser'
import { submission } from './submission'
import { siteSettings } from './siteSettings'
import { blockContent } from './blockContent'
import { externalImage } from './externalImage'
import { spotifyCard, youtubeCard, bookCard, linkCard } from './endCards'
import { podcastShow, podcastEpisode } from './podcast'
import { pushSend, pushStats } from './pushNotification'

export const schemaTypes = [
  // Documents
  article,
  author,
  section,
  tag,
  // Country records: the sourced figures behind each country pillar page
  country,
  archiveIssue,
  onlineIssue,
  advertiser,
  submission,
  siteSettings,
  // 5Talents Rewind, the weekly show, as a podcast
  podcastShow,
  podcastEpisode,
  // Written by the site after a push goes out; read-only here.
  pushSend,
  pushStats,
  // Objects
  blockContent,
  externalImage,
  // End-of-article cards a contributor can attach to their own piece
  spotifyCard,
  youtubeCard,
  bookCard,
  linkCard,
]
