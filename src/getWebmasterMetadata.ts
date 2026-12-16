import type { Payload } from 'payload'

import { getVerifications } from './getTrackingData.js'

export type WebmasterMetadata = {
  verification: {
    google?: string[]
    other?: Record<string, string[]>
  }
}

/**
 * Da usare in `generateMetadata` di Next.js: restituisce i tag di verifica
 * (es. <meta name="google-site-verification" content="...">), uno per ogni codice inserito.
 */
export const getWebmasterMetadata = async (payload: Payload): Promise<WebmasterMetadata> => {
  const verifications = await getVerifications(payload)

  const codes = (service: string) =>
    verifications.filter((v) => v.service === service).map((v) => v.code)
  const google = codes('google')
  const bing = codes('bing')

  return {
    verification: {
      ...(google.length ? { google } : {}),
      // Next.js non ha una chiave dedicata per Bing: i tag personalizzati passano da `other`
      ...(bing.length ? { other: { 'msvalidate.01': bing } } : {}),
    },
  }
}
