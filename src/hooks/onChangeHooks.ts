import type { CollectionConfig, PayloadRequest } from 'payload'

export type OnChange = (args: {
  collection: string
  operation: 'create' | 'delete' | 'update'
  req: PayloadRequest
}) => Promise<void> | void

export const onChangeHooks = (
  onChange: OnChange,
): Required<Pick<NonNullable<CollectionConfig['hooks']>, 'afterChange' | 'afterDelete'>> => {
  const run = async (args: Parameters<OnChange>[0]) => {
    // Un'invalidazione fallita non deve far fallire il salvataggio
    try {
      await onChange(args)
    } catch (err) {
      args.req.payload.logger.error({
        err,
        msg: `webmaster-tools: onChange failed after ${args.operation} on "${args.collection}"`,
      })
    }
  }

  return {
    afterChange: [
      ({ collection, operation, req }) => run({ collection: collection.slug, operation, req }),
    ],
    afterDelete: [
      ({ collection, req }) => run({ collection: collection.slug, operation: 'delete', req }),
    ],
  }
}
