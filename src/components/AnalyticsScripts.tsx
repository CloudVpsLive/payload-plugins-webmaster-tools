import type { Payload } from 'payload'

import type { TagOptions } from '../tags.js'

import { getAnalyticsIds, getConsent } from '../getTrackingData.js'
import { GtagScripts } from './GtagScripts.js'

/**
 * Server component da inserire nel <head> (o <body>) del layout Next.js:
 * carica gtag.js per ogni ID di Google Analytics inserito nel CMS.
 */
export const AnalyticsScripts = async ({
  consentMode,
  payload,
}: { payload: Payload } & TagOptions) => {
  const [ids, consent] = await Promise.all([getAnalyticsIds(payload), getConsent(payload)])

  if (!ids.length) {
    return null
  }

  return <GtagScripts consent={consent} consentMode={consentMode} ids={ids} />
}
