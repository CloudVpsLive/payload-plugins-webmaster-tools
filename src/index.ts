import type { CollectionConfig, Config } from 'payload'

import type { PluginMarker } from './getTrackingData.js'
import type { OnChange } from './hooks/onChangeHooks.js'

import { isAdminSession } from './access/isAdminSession.js'
import { analyticsCollection } from './collections/analytics.js'
import { webmasterToolsCollection } from './collections/webmasterTools.js'
import { consentGlobal } from './globals/consent.js'
import { blockApiKeyRefresh } from './hooks/blockApiKeyRefresh.js'
import { onChangeHooks } from './hooks/onChangeHooks.js'
import { protectAdminUsers } from './hooks/protectAdminUsers.js'

export { isAdminSession } from './access/isAdminSession.js'
export { getTrackingData, getTrackingTags } from './getTrackingData.js'
export { getWebmasterMetadata } from './getWebmasterMetadata.js'
export type { WebmasterMetadata } from './getWebmasterMetadata.js'
export type { OnChange } from './hooks/onChangeHooks.js'
export type { ConsentState, TagOptions, TrackingData, TrackingScript, TrackingTags } from './tags.js'

type CollectionKey = 'analytics' | 'webmasterTools'

export type WebmasterToolsPluginOptions = {
  /**
   * Access control for both collections. Overrides the defaults key by key.
   * By default only non-API-key users of the admin collection can create, update and delete.
   */
  access?: Pick<NonNullable<CollectionConfig['access']>, 'create' | 'delete' | 'read' | 'update'>
  /**
   * Keeps the collections in the config (so the database schema does not change),
   * but the helpers return nothing and no hooks are installed.
   */
  disabled?: boolean
  /** Called after an entry is created, updated or deleted, e.g. to purge cached pages. */
  onChange?: OnChange
  /** Receives each collection with the plugin defaults applied and returns the final config. */
  overrides?: Partial<Record<CollectionKey, (collection: CollectionConfig) => CollectionConfig>>
  /**
   * Blocks API keys, and users of other auth collections, from creating, updating or deleting
   * users of the admin collection (`admin.user`) over REST and GraphQL. Defaults to `true`.
   */
  protectAdminUsers?: boolean
  /** Custom collection slugs, e.g. if your app already has an `analytics` collection. */
  slugs?: Partial<Record<'consent' | CollectionKey, string>>
}

export const payloadPluginWebmasterTools =
  ({
    access = {},
    disabled = false,
    onChange,
    overrides = {},
    protectAdminUsers: protectAdmins = true,
    slugs = {},
  }: WebmasterToolsPluginOptions = {}) =>
  (config: Config): Config => {
    // Una chiave passata come `undefined` non deve cancellare il default restrittivo
    const definedAccess = Object.fromEntries(
      Object.entries(access).filter(([, fn]) => fn !== undefined),
    )

    const build = (kind: CollectionKey, base: CollectionConfig): CollectionConfig => {
      const defaults: CollectionConfig = {
        ...base,
        slug: slugs[kind] ?? base.slug,
        access: {
          create: isAdminSession,
          delete: isAdminSession,
          update: isAdminSession,
          ...definedAccess,
        },
      }
      const collection = overrides[kind]?.(defaults) ?? defaults
      const hooks = onChange && !disabled ? onChangeHooks(onChange) : undefined

      return {
        ...collection,
        custom: {
          ...collection.custom,
          webmasterToolsPlugin: { disabled, kind } satisfies PluginMarker,
        },
        hooks: hooks
          ? {
              ...collection.hooks,
              afterChange: [...(collection.hooks?.afterChange || []), ...hooks.afterChange],
              afterDelete: [...(collection.hooks?.afterDelete || []), ...hooks.afterDelete],
            }
          : collection.hooks,
      }
    }

    const existing = config.collections || []

    config.collections = [
      ...(disabled
        ? existing
        : existing.map((collection) => {
            if (!collection.auth) {
              return collection
            }

            const guards = [
              ...(typeof collection.auth === 'object' && collection.auth.useAPIKey
                ? [blockApiKeyRefresh]
                : []),
              // Quale sia la collection admin si sa solo a runtime: il controllo è nell'hook
              ...(protectAdmins ? [protectAdminUsers] : []),
            ]

            return {
              ...collection,
              hooks: {
                ...collection.hooks,
                beforeOperation: [...(collection.hooks?.beforeOperation || []), ...guards],
              },
            }
          })),
      build('webmasterTools', webmasterToolsCollection),
      build('analytics', analyticsCollection),
    ]

    const consentSlug = slugs.consent ?? consentGlobal.slug
    config.globals = [
      ...(config.globals || []),
      {
        ...consentGlobal,
        slug: consentSlug,
        access: {
          ...(access.read ? { read: access.read } : {}),
          update: access.update ?? isAdminSession,
        },
        custom: { webmasterToolsPlugin: { disabled, kind: 'consent' } satisfies PluginMarker },
        hooks:
          onChange && !disabled
            ? {
                afterChange: [
                  async ({ req }) => {
                    try {
                      await onChange({ collection: consentSlug, operation: 'update', req })
                    } catch (err) {
                      req.payload.logger.error({
                        err,
                        msg: `webmaster-tools: onChange failed after update on "${consentSlug}"`,
                      })
                    }
                  },
                ],
              }
            : {},
      },
    ]

    return config
  }
