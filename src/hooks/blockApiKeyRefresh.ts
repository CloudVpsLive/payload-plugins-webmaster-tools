import type { CollectionBeforeOperationHook } from 'payload'

import { Forbidden } from 'payload'

/**
 * Senza sessioni, `/refresh-token` scambia una API key per un JWT normale,
 * che supererebbe il controllo di `isAdminSession`.
 */
export const blockApiKeyRefresh: CollectionBeforeOperationHook = ({ operation, req }) => {
  if (operation === 'refresh' && req.user?._strategy === 'api-key') {
    throw new Forbidden(req.t)
  }
}
