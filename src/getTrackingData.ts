import type { Payload } from 'payload'

import type { TagOptions, TrackingData, TrackingTags } from './tags.js'

import { normalizeVerificationCode } from './normalize.js'
import { buildTags } from './tags.js'

type Kind = 'analytics' | 'webmasterTools'

export type PluginMarker = { disabled: boolean; kind: Kind }

const findDocs = async <T>(payload: Payload, kind: Kind): Promise<T[]> => {
  // Lo slug è configurabile: la collection si riconosce dal marker messo dal plugin,
  // così non si legge mai una collection omonima dell'app.
  const collection = payload.config.collections.find(
    ({ custom }) => (custom?.webmasterToolsPlugin as PluginMarker | undefined)?.kind === kind,
  )

  if (!collection || (collection.custom.webmasterToolsPlugin as PluginMarker).disabled) {
    return []
  }

  // Un tag di analytics non deve far cadere la pagina
  try {
    const { docs } = await payload.find({
      collection: collection.slug,
      limit: 0,
      overrideAccess: true,
      pagination: false,
    })
    return docs as unknown as T[]
  } catch (err) {
    payload.logger.error({
      err,
      msg: `webmaster-tools: could not read "${collection.slug}", rendering no tags for it`,
    })
    return []
  }
}

export const getVerifications = async (payload: Payload): Promise<TrackingData['verifications']> => {
  const docs = await findDocs<{ service: string; verificationCode: string }>(
    payload,
    'webmasterTools',
  )

  const unique = new Map<string, TrackingData['verifications'][number]>()
  for (const { service, verificationCode } of docs) {
    const code = normalizeVerificationCode(verificationCode ?? '')
    if (code) {
      unique.set(`${service}:${code}`, { code, service })
    }
  }

  return [...unique.values()]
}

export const getAnalyticsIds = async (payload: Payload): Promise<string[]> => {
  const docs = await findDocs<{ service: string; trackingId: string }>(payload, 'analytics')

  return [
    ...new Set(
      docs
        .filter((doc) => doc.service === 'google')
        .map((doc) => (doc.trackingId ?? '').trim())
        .filter(Boolean),
    ),
  ]
}

/** Valori salvati nel CMS, normalizzati e senza duplicati. Serializzabili. Solo lato server. */
export const getTrackingData = async (payload: Payload): Promise<TrackingData> => {
  const [verifications, analyticsIds] = await Promise.all([
    getVerifications(payload),
    getAnalyticsIds(payload),
  ])

  return { analyticsIds, verifications }
}

/** Come `getTrackingData`, ma già convertito nei tag da inserire nel <head>. Solo lato server. */
export const getTrackingTags = async (
  payload: Payload,
  options: TagOptions = {},
): Promise<TrackingTags> => buildTags(await getTrackingData(payload), options)
