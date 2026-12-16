# Changelog

All notable changes to `payload-plugin-webmaster-tools` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] — 2026-12-16

Adds support for Google Tag Manager and manual consent management from the admin panel. No breaking changes and no frontend changes needed.

> **Database:** this release adds one global (`analytics-consent`). If your SQLite or Postgres schema is managed with migrations, create and run one before deploying (`payload migrate:create`, then `payload migrate`). Until the table exists, the settings cannot be read and analytics is rendered with every consent denied.

### Added

- **Manual consent management.** New **Consent** entry in the Webmaster Tools menu (global `analytics-consent`):
  - A `Manage consent manually` switch, off by default. While it is off, the rendered output is unchanged.
  - Four checkboxes, all off (`denied`) by default: `analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`.
  - When at least one is ticked, a `gtag('consent', 'update', {...})` call with all four keys is composed server-side and rendered after the `denied` default and before `js`, `config` and any `gtm.js` request.
  - Read automatically by `<AnalyticsScripts>`, `getTrackingData` (new optional `consent` key, used by `<WebmasterHead>`) and `getTrackingTags`.
  - Fails closed: if the global cannot be read, every consent is rendered as `denied`.
  - Editable by admin sessions only by default; `access.update` applies to it, `onChange` fires on save, and its slug can be changed with `slugs.consent`.
  - New exported type `ConsentState`.
- Documentation on granting consent, from the admin panel or from a cookie banner.
- **Google Tag Manager container IDs.** The `trackingId` field of the `analytics` collection now accepts `GTM-XXXXXXX` in addition to `G-XXXXXXXXXX`. The prefix selects the loader: a container ID loads `https://www.googletagmanager.com/gtm.js?id=...` with the `dataLayer` snippet from Google's current installation page, and gets no `gtag('config', ...)` call. GA4 and GTM IDs can be used together.
- Supported by every output: `<AnalyticsScripts>`, `<WebmasterHead>` and `getTrackingTags`. Container IDs are returned by `getTrackingData` in `analyticsIds`, alongside measurement IDs.
- With `consentMode`, containers are requested from the inline script, after the `denied` default. A plain `<script async src>` would be hoisted by React above it.

### Changed

- The `service` option is labelled `Google Analytics / Tag Manager` in the admin panel. Its stored value is still `google`, so the schema is unchanged.
- The description and validation message of `trackingId` mention both ID formats.

### Notes

- If a container already fires a GA4 tag, do not also save that property's `G-` ID, or visits are counted twice.
- The legacy `<noscript>` iframe is not rendered. Google's current installation page no longer includes it.

## [1.0.1] — 2026-12-16

This release closes two privilege escalation problems in the default configuration, makes the plugin work on Payload 4 and outside Next.js, fixes several silent data-handling bugs, and adds Bing Webmaster Tools.

> **This is a security release, and it contains breaking changes despite the patch version number.** A `^1.0.0` range will pick it up automatically. The default permissions are stricter and verification codes are now validated.

Sites on Payload 3 + Next.js that edit these collections from the admin panel as a normal admin user do not need to change any code. Read [Breaking changes](#breaking-changes) and [Upgrading from 1.0.0](#upgrading-from-100) before you upgrade.

### Breaking changes

1. **Create, update and delete are restricted by default** on both collections.

   | Request made by | 1.0.0 on Payload 3 | This release |
   | --- | --- | --- |
   | Anonymous visitor | Denied | Denied |
   | User of the admin auth collection (`admin.user`), normal session | Allowed | Allowed |
   | User of **another** auth collection (members, customers, ...) | **Allowed** | Denied |
   | Request authenticated with an **API key**, including the key of an admin user | **Allowed** | Denied |

   *Who is affected:* apps with more than one auth collection that relied on non-admin users editing these records, and scripts or integrations that write them over REST or GraphQL with an API key.

   *How to migrate:* pass your own rules through the new `access` option. See "Access control" in the README.

2. **API keys can no longer call `refresh-token`.** On every auth collection that has `useAPIKey` enabled when the plugin runs, a `refresh` operation authenticated with an API key is rejected with `403`. Normal sessions refresh as before.

   *Why:* with `auth.useSessions: false`, Payload answers such a request with a regular JWT. That JWT is indistinguishable from a normal login and would bypass restriction 1.

   *Who is affected:* integrations that deliberately exchange an API key for a JWT. Note that this applies to the whole auth collection, not only to the plugin's collections. `disabled: true` turns it off.

3. **`verificationCode` is validated on save.** After trimming, and after extracting `content` if a whole `<meta>` tag was pasted, the value may contain only letters, digits, `-` and `_`. In 1.0.0 any string was accepted.

   *Who is affected:* anyone creating or re-saving an entry whose value contains other characters. Existing rows are not modified or deleted, and are still read by the helpers.

4. **Database schema: new value in a select field.** `webmaster-tools.service` gains the option `bing`. Databases that model selects as enums (Postgres) need a migration. See [Upgrading from 1.0.0](#upgrading-from-100).

5. **API keys, and users of other auth collections, can no longer write to the admin users collection** over REST or GraphQL (create, update, delete, restore a version).

   *Who is affected:* integrations that provision or edit admin users with an API key.

   *How to migrate:* perform those writes in server code with `overrideAccess: true`, or pass `protectAdminUsers: false` and enforce your own rules on the collection.

### Security

- **Fixed: takeover of an admin account.** The plugin's own access rules are only as strong as the admin accounts behind them, and with no `access` rules on the users collection those accounts could be taken over by changing their password over the REST API. Reproduced with a default users collection:

  | Request made by | Payload 3.96.0 | Payload 4.0.0-beta.14 | This release, both |
  | --- | --- | --- | --- |
  | API key of an admin user | Allowed | Allowed | Denied |
  | API key of another auth collection | Allowed | Denied | Denied |
  | Session of a user of another auth collection (e.g. a member) | Allowed | Denied | Denied |

  A new `beforeOperation` hook rejects `create`, `update`, `delete` and `restoreVersion` on the `admin.user` collection for those three kinds of request. Requests with `overrideAccess: true` and anonymous requests are not touched. See breaking change 5.
- **Fixed: any authenticated principal could add a Search Console verification code or a Google Analytics ID** (Payload 3). The collections declared no `access`, so Payload's default applied: "is there a logged-in user?". A site member could add their own verification code and claim the site in Search Console, or add their own measurement ID and receive the site's traffic data. Reproduced against 1.0.0 on Payload 3.96.0 (a user of a `members` collection received `201 Created`). On Payload 4.0.0-beta.14 the same request was already denied by Payload's own defaults; the plugin now states the rule explicitly on both majors.
- **Fixed: an API key could be exchanged for a session token** and then used to pass a session-only check, when `auth.useSessions` is `false`. See breaking change 2.
- An access rule passed as `undefined` (for example `update: condition ? rule : undefined`) does not remove the restrictive default for that operation.
- The helpers identify the plugin's collections by an internal marker, not by slug. An unrelated collection in the host app that happens to be called `analytics` is never read with `overrideAccess: true` or rendered into the page.

### Added

- **Bing Webmaster Tools.** New `Bing Webmaster Tools` option in the `service` select of `webmaster-tools`, rendered as `<meta name="msvalidate.01" content="...">`. Supported by every output: `getWebmasterMetadata` (under `verification.other`), `getTrackingData`, `getTrackingTags` and `<WebmasterHead>`. The whole tag given by Bing can be pasted into the field.
- **`getTrackingData(payload)`** — framework-agnostic, server-side. Returns serializable, normalized and de-duplicated values:

  ```ts
  {
    verifications: { service: string; code: string }[]
    analyticsIds: string[]
  }
  ```

- **`getTrackingTags(payload, options?)`** — framework-agnostic, server-side. Returns the tags as data:

  ```ts
  {
    meta: { name: string; content: string }[]
    scripts: ({ src: string; async: true } | { children: string })[]
  }
  ```

- **`<WebmasterHead data={...} />`**, exported from the new entry point `payload-plugin-webmaster-tools/react`. A plain React component for any React frontend, including TanStack Start. It renders one `<meta>` per verification code and the gtag scripts. It does not query the database and has no runtime dependency on Payload.
- **Google Consent Mode v2**, opt-in through `consentMode` on `<AnalyticsScripts>`, `<WebmasterHead>` and `getTrackingTags`. Emits a `gtag('consent', 'default', ...)` call with `ad_storage`, `ad_user_data`, `ad_personalization` and `analytics_storage` set to `denied`, ahead of the `js` and `config` calls. Off by default.
- **Plugin options.** `payloadPluginWebmasterTools()` still works with no arguments and now also accepts:
  - `access` — override `create`, `read`, `update`, `delete`, key by key, for both collections.
  - `onChange` — callback run after every create, update and delete, with `{ collection, operation, req }`. Intended for purging caches or static pages. Errors are logged and do not fail the save.
  - `overrides` — `{ webmasterTools, analytics }`, each a function that receives the collection config with the plugin defaults applied and returns the final one.
  - `slugs` — `{ webmasterTools, analytics }`, custom collection slugs. The helpers follow them automatically.
  - `protectAdminUsers` — default `true`. Set to `false` to remove the protection of admin accounts described under Security.
  - `disabled` — keeps the collections in the config so the schema does not change, while the helpers return nothing and no hooks are installed.
- **`isAdminSession`** is exported, so custom access rules can build on the default (for example, admin session **and** a specific role).
- Exported TypeScript types: `TrackingData`, `TrackingTags`, `TrackingScript`, `TagOptions`, `OnChange`, `WebmasterMetadata`.
- `CHANGELOG.md` is shipped in the npm package.

### Changed

- **Peer dependency** widened from `^3.96.0` to `^3.96.0 || ^4.0.0-beta.14`. See [Compatibility](#compatibility) for what this range does and does not include.
- `getWebmasterMetadata` and `AnalyticsScripts` are now thin wrappers over the framework-agnostic helpers. Their import paths, signatures and output for existing Google data are unchanged. `AnalyticsScripts` gains the optional `consentMode` prop.
- `WebmasterMetadata['verification']` gains the optional key `other`, present only when at least one Bing code exists.
- The admin description of `verificationCode` now mentions that a whole tag can be pasted.

### Fixed

- **Helpers threw `Forbidden` on Payload 4.** The Payload 4 Local API enforces access control by default, and the helpers called `payload.find` without `overrideAccess`, so both `getWebmasterMetadata` and `AnalyticsScripts` failed for anonymous visitors. Every server-side read now passes `overrideAccess: true` explicitly.
- **A measurement ID with surrounding whitespace was accepted and then never rendered.** Validation tested the trimmed value, the untrimmed value was stored, and rendering tested the stored value. The value is now trimmed in a `beforeValidate` hook, and also on read, so rows saved by 1.0.0 start working without being re-saved.
- **Pasting the whole `<meta ...>` tag as a verification code stored the whole tag**, which produced a broken meta tag on the site. The `content` value is now extracted on save, and on read for rows saved by 1.0.0.
- **Duplicate entries produced duplicate output.** The same measurement ID saved twice emitted two `gtag('config', ...)` calls; the same verification code saved twice emitted two identical meta tags. Values are de-duplicated on read. No unique index is added, so existing duplicate rows do not block a migration.
- **A failing query could take down the whole page.** An exception from `payload.find` propagated to the layout. Each read is now caught separately, logged through `payload.logger`, and yields no tags for that collection only.

### Compatibility

| Payload | Status |
| --- | --- |
| 3.96.0 | Full test suite, plus the packed tarball in a Next.js 16.4.6 production build |
| 4.0.0-beta.14 | Full plugin test suite, plus the packed tarball in a TanStack Start 1.170.1 production build (Vite 8.4.4) |
| Other 3.x from 3.96, later 4.0.0 betas, 4.0.0 and later 4.x | Allowed by the peer range, not tested individually |
| 4.0.0 `canary` and `internal` builds | Matched by semver (they sort after `beta`), not tested, not supported |
| 4.1.0-beta.x and other prereleases of later versions | **Not** matched by the range: semver only admits prereleases of the exact version named in it |
| Below 3.96.0, 5.x | Not supported |

All integration and app tests ran on SQLite, with Node.js 24. Postgres and MongoDB were not exercised for this release.

### Upgrading from 1.0.0

1. Upgrade the package.
2. **Postgres:** create and run a migration for the new `bing` enum value (`payload migrate:create`, review it, then `payload migrate`). SQLite stores the field as text and MongoDB has no schema for it.
3. If anything other than a signed-in admin user writes to `webmaster-tools` or `analytics`, configure the `access` option.
4. If an integration exchanges an API key for a JWT through `refresh-token`, move it to using the API key directly.
5. **Audit existing rows.** The new defaults do not remove anything created while 1.0.0 was installed. Open both collections and delete any verification code or measurement ID you do not recognise. Also check the owners listed in Search Console and Bing Webmaster Tools.
6. **Audit your admin users.** The fix does not undo a takeover that already happened. Check that you recognise every user in the admin collection, and if API keys or member signups existed while 1.0.0 was running, rotate admin passwords and API keys.

### Known limitations

- `onChange` runs inside the Payload operation. With a transactional database it can fire before the transaction commits; a purge that immediately re-reads the data should be deferred or queued.
- When a read fails, the page renders without tags. If that response is prerendered or cached, the cached copy has no tags until it is regenerated.
- The protection of admin accounts and the API key protection for `refresh-token` are attached to the auth collections present in the config when the plugin runs. Auth collections added by a plugin listed *after* this one are not covered: list this plugin last.
- Consent Mode support sets the default state only. Showing a banner and calling `gtag('consent', 'update', ...)` is the responsibility of the site, and `gtag.js` is still loaded before consent is given.
- DNS-based verification (domain properties) is not supported.

## [1.0.0] — 2026-12-15

Initial release.

### Added

- `payloadPluginWebmasterTools()` plugin for Payload `^3.96.0`.
- `webmaster-tools` collection for Google Search Console HTML-tag verification codes.
- `analytics` collection for Google Analytics 4 measurement IDs, validated against `G-XXXXXXXXXX`.
- `getWebmasterMetadata(payload)` helper for Next.js `generateMetadata`.
- `AnalyticsScripts` React Server Component, exported from `payload-plugin-webmaster-tools/rsc`.
