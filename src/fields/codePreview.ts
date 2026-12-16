import type { UIField } from 'payload'

import type { PluginMarker } from '../getTrackingData.js'

export const codePreviewField = (kind: PluginMarker['kind']): UIField => ({
  name: 'codePreview',
  type: 'ui',
  admin: {
    components: {
      Field: {
        clientProps: { kind },
        exportName: 'CodePreview',
        path: 'payload-plugin-webmaster-tools/client',
      },
    },
    disableBulkEdit: true,
    disableListColumn: true,
  },
})
