import type { CollectionConfig } from 'payload'

import { codePreviewField } from '../fields/codePreview.js'
import { normalizeVerificationCode } from '../normalize.js'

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
      options: [
        { label: 'Google Search Console', value: 'google' },
        { label: 'Bing Webmaster Tools', value: 'bing' },
      ],
      required: true,
    },
    {
      name: 'verificationCode',
      type: 'text',
      admin: {
        description:
          'The "content" value of the meta tag provided by the service. If you paste the whole tag, the value is extracted on save.',
      },
      hooks: {
        beforeValidate: [
          ({ value }) => (typeof value === 'string' ? normalizeVerificationCode(value) : value),
        ],
      },
      required: true,
      validate: (value: null | string | undefined) =>
        typeof value === 'string' && /^[\w-]+$/.test(value)
          ? true
          : 'Enter a valid verification code: letters, numbers, "-" and "_" only.',
    },
    codePreviewField('webmasterTools'),
  ],
  labels: {
    plural: 'Webmaster Tools',
    singular: 'Webmaster Tool',
  },
}
