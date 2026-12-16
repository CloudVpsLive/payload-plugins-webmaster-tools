'use client'

import { useFormFields } from '@payloadcms/ui'

import type { PluginMarker } from '../getTrackingData.js'
import type { ConsentState, TrackingScript } from '../tags.js'

import { normalizeVerificationCode } from '../normalize.js'
import { buildScripts, buildTags, consentKeys } from '../tags.js'

type Kind = PluginMarker['kind']

const scriptToHtml = ({ children, src }: TrackingScript): string =>
  src ? `<script async src="${src}"></script>` : `<script>${children}</script>`

/** Il codice che la voce aperta nel form genera sul sito; stringa vuota se non genera nulla. */
export const previewCode = (kind: Kind, values: Record<string, unknown>): string => {
  const text = (name: string) => {
    const value = values[name]
    return typeof value === 'string' ? value.trim() : ''
  }

  if (kind === 'webmasterTools') {
    const code = normalizeVerificationCode(text('verificationCode'))
    if (!/^[\w-]+$/.test(code)) {
      return ''
    }

    return buildTags({ analyticsIds: [], verifications: [{ code, service: text('service') }] })
      .meta.map(({ name, content }) => `<meta name="${name}" content="${content}">`)
      .join('\n')
  }

  if (kind === 'analytics') {
    return buildScripts([text('trackingId')])
      .map(scriptToHtml)
      .join('\n')
  }

  if (!values.enabled) {
    return ''
  }

  const consent = Object.fromEntries(
    consentKeys.map((key) => [key, values[key] ? 'granted' : 'denied']),
  ) as ConsentState
  // Il primo script è quello dei consensi; l'ID serve solo a farlo generare
  const [script] = buildScripts(['G-PREVIEW'], {}, consent)

  return `<script>${script.children?.replace(/;(?=gtag\('consent')/g, ';\n')}</script>`
}

const emptyText: Record<Kind, string> = {
  analytics: 'Enter a valid Tracking ID to see the code added to your site.',
  consent: 'Manual consent is off: no consent choices are added to your site.',
  webmasterTools: 'Enter a valid verification code to see the meta tag added to your site.',
}

// `:has` limita lo stile alle sole schermate che contengono l'anteprima
const scope = '.document-fields:has(.wmt-preview)'

const css = `
${scope} .render-fields:has(> .wmt-preview) {
  background: var(--theme-elevation-0);
  border: 1px solid var(--theme-elevation-150);
  border-radius: 12px;
  padding: 24px;
}
${scope} .field-type input[type='text'],
${scope} .field-type .rs__control {
  border-radius: 8px;
}
${scope} .field-type input[type='text']:focus,
${scope} .field-type .rs__control--is-focused {
  border-color: #087a4b;
  box-shadow: 0 0 0 3px rgb(8 122 75 / 15%);
}
${scope} .checkbox-input__input {
  border-radius: 5px;
}
${scope} .checkbox-input--checked .checkbox-input__input {
  background: #087a4b;
  border-color: #087a4b;
  color: #fff;
}
.wmt-preview {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  min-width: 0;
}
.wmt-preview__label {
  color: var(--theme-elevation-600);
}
.wmt-preview__code {
  margin: 0;
  background: #1a2420;
  color: #d5dfda;
  border-radius: 12px;
  padding: 16px 18px;
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.wmt-preview__code--empty {
  color: #8a9892;
}
`

export const CodePreview = ({ kind }: { kind: Kind }) => {
  const code = useFormFields(([fields]) =>
    previewCode(
      kind,
      Object.fromEntries(
        ['service', 'verificationCode', 'trackingId', 'enabled', ...consentKeys].map((name) => [
          name,
          fields[name]?.value,
        ]),
      ),
    ),
  )

  return (
    <div className="wmt-preview">
      <style>{css}</style>
      <div className="wmt-preview__label">Code preview</div>
      <pre className={`wmt-preview__code${code ? '' : ' wmt-preview__code--empty'}`}>
        {code || emptyText[kind]}
      </pre>
    </div>
  )
}
