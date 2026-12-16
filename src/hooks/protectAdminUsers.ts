import type { CollectionBeforeOperationHook } from 'payload'

import { Forbidden } from 'payload'

const writes: string[] = ['create', 'delete', 'restoreVersion', 'update']

/**
 * Chi può scrivere sugli utenti admin può diventare admin (basta cambiare una password).
 * Blocca le scritture sulla collection `admin.user` fatte con una API key o da un utente
 * di un'altra auth collection. Il codice server con `overrideAccess: true` non è toccato,
 * né le richieste anonime (reset password, eventuale registrazione pubblica dell'app).
 */
export const protectAdminUsers: CollectionBeforeOperationHook = ({
  collection,
  operation,
  overrideAccess,
  req,
}) => {
  const adminSlug = req.payload.config.admin.user

  if (overrideAccess || !req.user || collection.slug !== adminSlug || !writes.includes(operation)) {
    return
  }

  if (req.user._strategy === 'api-key' || req.user.collection !== adminSlug) {
    throw new Forbidden(req.t)
  }
}
