import type { Field, GlobalConfig } from 'payload'

import { codePreviewField } from '../fields/codePreview.js'
import { consentKeys } from '../tags.js'

const labels: Record<(typeof consentKeys)[number], [string, string]> = {
  ad_personalization: ['Ad personalization', 'Personalized advertising and remarketing.'],
  ad_storage: ['Ad storage', 'Advertising cookies.'],
  ad_user_data: ['Ad user data', 'Sending user data to Google for advertising.'],
  analytics_storage: ['Analytics storage', 'Analytics cookies, for example Google Analytics 4.'],
}

export const consentGlobal: GlobalConfig = {
  slug: 'analytics-consent',
  admin: {
    group: 'Webmaster Tools',
  },
  fields: [
    {
      name: 'enabled',
      type: 'checkbox',
      admin: {
        description:
          'Turns on Google Consent Mode v2. Every consent starts as denied; the ones you tick below are granted to ALL visitors, without asking them. Where consent is required by law (for example in the EU), use a cookie banner instead.',
      },
      defaultValue: false,
      label: 'Manage consent manually',
    },
    ...consentKeys.map(
      (name): Field => ({
        name,
        type: 'checkbox',
        admin: {
          condition: (data) => Boolean(data?.enabled),
          description: labels[name][1],
        },
        defaultValue: false,
        label: labels[name][0],
      }),
    ),
    codePreviewField('consent'),
  ],
  label: 'Consent',
}
