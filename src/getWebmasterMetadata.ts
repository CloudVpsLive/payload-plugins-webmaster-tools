import type { Payload } from 'payload'

export type WebmasterMetadata = {
  verification: {
    google?: string[]
  }
}

/**
 * Da usare in `generateMetadata` di Next.js: restituisce i tag di verifica
 * (es. <meta name="google-site-verification" content="...">), uno per ogni codice inserito.
 */
export const getWebmasterMetadata = async (payload: Payload): Promise<WebmasterMetadata> => {
  const { docs } = (await payload.find({
    collection: 'webmaster-tools' as never,
    limit: 0,
    pagination: false,
  })) as unknown as { docs: { service: string; verificationCode: string }[] }

  const google = docs.filter((doc) => doc.service === 'google').map((doc) => doc.verificationCode)

  return { verification: google.length ? { google } : {} }
}
