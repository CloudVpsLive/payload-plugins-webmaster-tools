import type { Config } from 'payload'

import { analyticsCollection } from './collections/analytics.js'
import { webmasterToolsCollection } from './collections/webmasterTools.js'

export { getWebmasterMetadata } from './getWebmasterMetadata.js'

export const payloadPluginWebmasterTools =
  () =>
  (config: Config): Config => {
    config.collections = [
      ...(config.collections || []),
      webmasterToolsCollection,
      analyticsCollection,
    ]

    return config
  }
