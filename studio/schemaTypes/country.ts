import { defineType, defineField, defineArrayMember } from 'sanity'
import { EarthGlobeIcon } from '@sanity/icons/EarthGlobe'

/**
 * One record per country: the structured data its pillar page and every one
 * of its cluster pages share.
 *
 * The text of "Christianity in Vietnam" lives in an `article` with
 * pageRole == "pillar". What lives HERE is everything a student or researcher
 * would want to check: each figure with its year, its source and the day we
 * looked it up. Keeping the figures out of the prose means a number is changed
 * in one place and every page that shows it follows.
 *
 * House rules (claude/country-pillar-pages-plan.md):
 * - Backbone sources are the country's own census or religious-affairs office,
 *   the churches' own registers, and Pew.
 * - Joshua Project is one cited figure at most, attributed and linked. Its
 *   terms do not allow more.
 * - A portrait, not an audit: a small percentage always sits beside what those
 *   people built.
 */

const sourceFields = [
  defineField({
    name: 'sourceName',
    title: 'Source',
    type: 'string',
    description: 'Who published the figure, e.g. "General Statistics Office of Vietnam, 2019 census".',
    validation: (r) => r.required(),
  }),
  defineField({ name: 'sourceUrl', title: 'Source link', type: 'url' }),
]

export const country = defineType({
  name: 'country',
  title: 'Country',
  type: 'document',
  icon: EarthGlobeIcon,
  groups: [
    { name: 'identity', title: 'Identity', default: true },
    { name: 'facts', title: 'Facts' },
    { name: 'timeline', title: 'Timeline' },
    { name: 'denominations', title: 'Denominations' },
  ],
  fields: [
    // ---- Identity --------------------------------------------------------
    defineField({
      name: 'name',
      type: 'string',
      group: 'identity',
      description: 'As a reader would say it: "Vietnam", "South Korea", "Hong Kong".',
      validation: (r) => r.required(),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      group: 'identity',
      options: { source: 'name', maxLength: 40 },
      validation: (r) => r.required(),
    }),
    defineField({
      name: 'isoCode',
      title: 'ISO code',
      type: 'string',
      group: 'identity',
      description: 'Two letters, e.g. VN, IN, HK. Used for structured data and sorting.',
      validation: (r) =>
        r.custom((v) => (!v || /^[A-Z]{2}$/.test(v) ? true : 'Two capital letters, e.g. VN.')),
    }),
    defineField({
      name: 'region',
      type: 'string',
      group: 'identity',
      options: {
        list: [
          'South Asia',
          'Southeast Asia',
          'East Asia',
          'Central Asia',
          'Middle East',
          'Africa',
          'Europe',
          'North America',
          'Latin America',
          'Oceania',
        ],
      },
    }),
    defineField({
      name: 'summary',
      title: 'One-line summary',
      type: 'text',
      rows: 2,
      group: 'identity',
      description: 'One sentence on the Christian life of this country. Shown on cards that link to its pillar page.',
      validation: (r) => r.max(200).warning('Keep under 200 characters.'),
    }),

    // ---- Facts -----------------------------------------------------------
    defineField({
      name: 'facts',
      title: 'Facts',
      type: 'array',
      group: 'facts',
      description:
        'One row per figure. No figure without a source and a year. The first six rows marked "At a glance" fill the box at the top of the pillar page.',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'fact',
          fields: [
            defineField({
              name: 'label',
              type: 'string',
              description: 'What is being counted: "Catholics", "Protestants", "Catholic dioceses".',
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'value',
              type: 'string',
              description: 'As printed: "5.9 million", "27", "6.1%". Text, so it can carry units.',
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'year',
              type: 'number',
              description: 'The year the figure describes, not the year we found it.',
              validation: (r) => r.required().integer().min(1000).max(2100),
            }),
            defineField({
              name: 'basis',
              title: 'Measured or estimate',
              type: 'string',
              options: {
                list: [
                  { title: 'Measured - a census, a register, a count', value: 'measured' },
                  { title: 'Estimate - a survey projection or an informed estimate', value: 'estimate' },
                ],
                layout: 'radio',
              },
              validation: (r) => r.required(),
            }),
            ...sourceFields,
            defineField({
              name: 'checkedOn',
              title: 'Checked on',
              type: 'date',
              description: 'The day one of us last opened the source and confirmed the figure.',
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'atAGlance',
              title: 'Show in the At a glance box',
              type: 'boolean',
              initialValue: false,
            }),
            defineField({
              name: 'note',
              type: 'string',
              description: 'Optional. A caveat the reader needs, e.g. "Counts registered members only."',
            }),
          ],
          preview: {
            select: { label: 'label', value: 'value', year: 'year', source: 'sourceName', basis: 'basis' },
            prepare({ label, value, year, source, basis }) {
              return {
                title: `${label ?? 'Fact'}: ${value ?? '?'}`,
                subtitle: [year, basis, source].filter(Boolean).join(' - '),
              }
            },
          },
        }),
      ],
    }),

    // ---- Timeline --------------------------------------------------------
    defineField({
      name: 'timeline',
      type: 'array',
      group: 'timeline',
      description: 'Dated events, oldest first. Each needs a source.',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'timelineEvent',
          fields: [
            defineField({ name: 'year', type: 'number', validation: (r) => r.required().integer() }),
            defineField({
              name: 'event',
              title: 'What happened',
              type: 'string',
              validation: (r) => r.required().max(200),
            }),
            ...sourceFields,
            defineField({
              name: 'article',
              title: 'Our report on it',
              type: 'reference',
              to: [{ type: 'article' }],
              description: 'Optional. Links the timeline entry to our own piece.',
            }),
          ],
          preview: {
            select: { year: 'year', event: 'event' },
            prepare({ year, event }) {
              return { title: `${year ?? '?'} - ${event ?? ''}` }
            },
          },
        }),
      ],
    }),

    // ---- Denominations ---------------------------------------------------
    defineField({
      name: 'denominations',
      type: 'array',
      group: 'denominations',
      description: 'The churches present in the country, largest first.',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'denomination',
          fields: [
            defineField({ name: 'name', type: 'string', validation: (r) => r.required() }),
            defineField({
              name: 'family',
              type: 'string',
              options: {
                list: [
                  { title: 'Catholic', value: 'catholic' },
                  { title: 'Protestant', value: 'protestant' },
                  { title: 'Orthodox', value: 'orthodox' },
                  { title: 'Other', value: 'other' },
                ],
              },
              validation: (r) => r.required(),
            }),
            defineField({
              name: 'arrivedYear',
              title: 'Year it arrived or was founded',
              type: 'number',
              validation: (r) => r.integer(),
            }),
            defineField({ name: 'members', title: 'Membership', type: 'string', description: 'As printed, e.g. "1.2 million".' }),
            defineField({ name: 'membersYear', title: 'Membership year', type: 'number', validation: (r) => r.integer() }),
            defineField({ name: 'sourceName', title: 'Source', type: 'string' }),
            defineField({ name: 'sourceUrl', title: 'Source link', type: 'url' }),
            defineField({ name: 'website', title: 'Official website', type: 'url' }),
          ],
          preview: {
            select: { title: 'name', family: 'family', members: 'members' },
            prepare({ title, family, members }) {
              return { title, subtitle: [family, members].filter(Boolean).join(' - ') }
            },
          },
        }),
      ],
    }),
  ],
  orderings: [{ name: 'name', title: 'Name', by: [{ field: 'name', direction: 'asc' }] }],
  preview: {
    select: { title: 'name', subtitle: 'region' },
  },
})
