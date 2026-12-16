/**
 * Funzioni pure, senza dipendenze da Payload: usabili sia lato server sia nel bundle client.
 */

export type TrackingData = {
  analyticsIds: string[]
  verifications: { code: string; service: string }[]
}

export type TrackingScript =
  | { async: true; children?: never; src: string }
  | { async?: never; children: string; src?: never }

export type TrackingTags = {
  meta: { content: string; name: string }[]
  scripts: TrackingScript[]
}

export type TagOptions = {
  /** Imposta Google Consent Mode v2 con tutti i consensi su `denied` come default. */
  consentMode?: boolean
}

const metaNames: Record<string, string> = {
  bing: 'msvalidate.01',
  google: 'google-site-verification',
}

const gtagStub =
  'window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}'

const consentDefault = `${gtagStub}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'});`

export const buildScripts = (
  analyticsIds: string[],
  { consentMode }: TagOptions = {},
): TrackingScript[] => {
  // Gli ID finiscono in uno script inline: vanno ricontrollati prima di renderli
  const ids = [...new Set(analyticsIds)].filter((id) => /^G-[A-Z0-9]+$/.test(id))

  if (!ids.length) {
    return []
  }

  return [
    ...(consentMode ? [{ children: consentDefault }] : []),
    { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${ids[0]}` },
    {
      children: `${gtagStub}gtag('js',new Date());${ids
        .map((id) => `gtag('config','${id}');`)
        .join('')}`,
    },
  ]
}

export const buildTags = (data: TrackingData, options: TagOptions = {}): TrackingTags => ({
  meta: data.verifications
    .filter(({ service }) => Object.hasOwn(metaNames, service))
    .map(({ code, service }) => ({ name: metaNames[service], content: code })),
  scripts: buildScripts(data.analyticsIds, options),
})
