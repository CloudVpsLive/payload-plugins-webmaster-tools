import type { TagOptions, TrackingData } from '../tags.js'

import { buildTags } from '../tags.js'
import { GtagScripts } from './GtagScripts.js'

/**
 * Da renderizzare direttamente nel <head>. Non passare questi meta a `head()` di
 * TanStack Router: deduplica per `name` e terrebbe un solo codice di verifica.
 */
export const WebmasterHead = ({
  consentMode,
  data,
}: { data: TrackingData } & TagOptions) => (
  <>
    {buildTags(data).meta.map(({ name, content }) => (
      <meta content={content} key={`${name}:${content}`} name={name} />
    ))}
    <GtagScripts consent={data.consent} consentMode={consentMode} ids={data.analyticsIds} />
  </>
)
