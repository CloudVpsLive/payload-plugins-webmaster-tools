import type { ConsentState, TagOptions } from '../tags.js'

import { buildScripts } from '../tags.js'

export const GtagScripts = ({
  consent,
  consentMode,
  ids,
}: { consent?: ConsentState; ids: string[] } & TagOptions) => (
  <>
    {buildScripts(ids, { consentMode }, consent).map((script) =>
      script.src !== undefined ? (
        <script async key={script.src} src={script.src} />
      ) : (
        <script dangerouslySetInnerHTML={{ __html: script.children }} key={script.children} />
      ),
    )}
  </>
)
