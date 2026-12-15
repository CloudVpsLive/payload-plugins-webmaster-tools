import type { CollectionConfig } from 'payload'

export const webmasterToolsCollection: CollectionConfig = {
  slug: 'webmaster-tools',
  admin: {
    group: 'Webmaster Tools',
    useAsTitle: 'verificationCode',
  },
  fields: [
    {
      name: 'service',
      type: 'select',
      defaultValue: 'google',
      options: [{ label: 'Google Search Console', value: 'google' }],
      required: true,
    },
    {
      name: 'verificationCode',
      type: 'text',
      admin: {
        description:
          'Only the "content" value of the meta tag provided by the service (not the whole tag).',
      },
      required: true,
    },
  ],
  labels: {
    plural: 'Webmaster Tools',
    singular: 'Webmaster Tool',
  },
}
