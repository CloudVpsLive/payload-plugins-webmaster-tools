import type { CollectionConfig } from 'payload'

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
      options: [{ label: 'Google Analytics', value: 'google' }],
      required: true,
    },
    {
      name: 'trackingId',
      type: 'text',
      admin: {
        description: 'Google Analytics 4 measurement ID, e.g. G-XXXXXXXXXX.',
      },
      hooks: {
        beforeValidate: [({ value }) => (typeof value === 'string' ? value.trim() : value)],
      },
      required: true,
      validate: (value: null | string | undefined) =>
        typeof value === 'string' && /^G-[A-Z0-9]+$/.test(value.trim())
          ? true
          : 'Enter a valid measurement ID, e.g. G-XXXXXXXXXX.',
    },
  ],
  labels: {
    plural: 'Analytics',
    singular: 'Analytics',
  },
}
