import type { TagOptions } from '../tags.js'

import { buildScripts } from '../tags.js'

export const GtagScripts = ({ consentMode, ids }: { ids: string[] } & TagOptions) => (
  <>
    {buildScripts(ids, { consentMode }).map((script) =>
      script.src !== undefined ? (
        <script async key={script.src} src={script.src} />
      ) : (
        <script dangerouslySetInnerHTML={{ __html: script.children }} key={script.children} />
      ),
    )}
  </>
)
