import type { PayloadRequest } from 'payload'

/**
 * Consente l'operazione solo agli utenti della collection del pannello admin
 * (`admin.user`) e mai alle richieste autenticate con una API key.
 */
export const isAdminSession = ({ req }: { req: PayloadRequest }): boolean =>
  Boolean(req.user) &&
  req.user?.collection === req.payload.config.admin.user &&
  req.user?._strategy !== 'api-key'
