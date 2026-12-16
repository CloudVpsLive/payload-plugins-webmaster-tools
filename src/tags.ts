/**
 * Funzioni pure, senza dipendenze da Payload: usabili sia lato server sia nel bundle client.
 */

export const consentKeys = [
  'analytics_storage',
  'ad_storage',
  'ad_user_data',
  'ad_personalization',
] as const

export type ConsentState = Record<(typeof consentKeys)[number], 'denied' | 'granted'>

export type TrackingData = {
  analyticsIds: string[]
  /** Presente solo se la gestione manuale dei consensi è attiva nell'admin. */
  consent?: ConsentState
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

const consentUpdate = (consent: ConsentState | undefined): string => {
  if (!consent || !consentKeys.some((key) => consent[key] === 'granted')) {
    return ''
  }

  // Chiavi e valori sono ricostruiti qui: nulla di ciò che arriva in input finisce nello script
  const state = consentKeys
    .map((key) => `${key}:'${consent[key] === 'granted' ? 'granted' : 'denied'}'`)
    .join(',')

  return `gtag('consent','update',{${state}});`
}

export const buildScripts = (
  analyticsIds: string[],
  { consentMode }: TagOptions = {},
  consent?: ConsentState,
): TrackingScript[] => {
  // Gli ID finiscono in uno script inline: vanno ricontrollati prima di renderli
  const ids = [...new Set(analyticsIds)]
  const measurementIds = ids.filter((id) => /^G-[A-Z0-9]+$/.test(id))
  const containerIds = ids.filter((id) => /^GTM-[A-Z0-9]+$/.test(id))

  if (!measurementIds.length && !containerIds.length) {
    return []
  }

  const gtag: TrackingScript[] = measurementIds.length
    ? [{ async: true, src: `https://www.googletagmanager.com/gtag/js?id=${measurementIds[0]}` }]
    : []
  const containers = containerIds.map((id) => `https://www.googletagmanager.com/gtm.js?id=${id}`)
  const init = `${gtagStub}gtag('js',new Date());${measurementIds
    .map((id) => `gtag('config','${id}');`)
    .join('')}`

  if (!consentMode && !consent) {
    return [
      ...gtag,
      ...containers.map((src): TrackingScript => ({ async: true, src })),
      { children: init },
    ]
  }

  // React sposta i <script async src> in cima al <head>. Un container GTM fa partire
  // i suoi tag appena caricato, quindi va richiesto da qui, dopo il default `denied`.
  const loaders = containers
    .map(
      (src) =>
        `(function(s){s.async=true;s.src='${src}';document.head.appendChild(s)})(document.createElement('script'));`,
    )
    .join('')

  return [
    { children: consentDefault + consentUpdate(consent) },
    ...gtag,
    { children: init + loaders },
  ]
}

export const buildTags = (data: TrackingData, options: TagOptions = {}): TrackingTags => ({
  meta: data.verifications
    .filter(({ service }) => Object.hasOwn(metaNames, service))
    .map(({ code, service }) => ({ name: metaNames[service], content: code })),
  scripts: buildScripts(data.analyticsIds, options, data.consent),
})
