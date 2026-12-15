import type { Payload } from 'payload'

/**
 * Server component da inserire nel <head> (o <body>) del layout Next.js:
 * carica gtag.js per ogni ID di Google Analytics inserito nel CMS.
 */
export const AnalyticsScripts = async ({ payload }: { payload: Payload }) => {
  const { docs } = (await payload.find({
    collection: 'analytics' as never,
    limit: 0,
    pagination: false,
  })) as unknown as { docs: { service: string; trackingId: string }[] }

  const ids = docs
    .filter((doc) => doc.service === 'google' && /^G-[A-Z0-9]+$/.test(doc.trackingId))
    .map((doc) => doc.trackingId)

  if (!ids.length) {
    return null
  }

  const init = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${ids
    .map((id) => `gtag('config','${id}');`)
    .join('')}`

  return (
    <>
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${ids[0]}`} />
      <script dangerouslySetInnerHTML={{ __html: init }} />
    </>
  )
}
