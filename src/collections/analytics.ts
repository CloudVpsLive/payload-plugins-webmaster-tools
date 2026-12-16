import type { CollectionConfig } from 'payload'

import { codePreviewField } from '../fields/codePreview.js'

export const analyticsCollection: CollectionConfig = {
  slug: 'analytics',
  admin: {
    group: 'Webmaster Tools',
    useAsTitle: 'trackingId',
  },
  fields: [
    {
      name: 'service',
      type: 'select',
      defaultValue: 'google',
      options: [{ label: 'Google Analytics / Tag Manager', value: 'google' }],
      required: true,
    },
    {
      name: 'trackingId',
      type: 'text',
      admin: {
        description:
          'Google Analytics 4 measurement ID (G-XXXXXXXXXX) or Google Tag Manager container ID (GTM-XXXXXXX).',
      },
      hooks: {
        beforeValidate: [({ value }) => (typeof value === 'string' ? value.trim() : value)],
      },
      required: true,
      validate: (value: null | string | undefined) =>
        typeof value === 'string' && /^(?:G|GTM)-[A-Z0-9]+$/.test(value.trim())
          ? true
          : 'Enter a valid ID, e.g. G-XXXXXXXXXX or GTM-XXXXXXX.',
    },
    codePreviewField('analytics'),
  ],
  labels: {
    plural: 'Analytics',
    singular: 'Analytics',
  },
}
