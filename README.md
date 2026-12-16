# Payload Plugin Webmaster Tools

**By [cloudvps.live](https://cloudvps.live)** · Free and open source · MIT license

[![npm version](https://img.shields.io/npm/v/payload-plugin-webmaster-tools?logo=npm&color=cb3837)](https://www.npmjs.com/package/payload-plugin-webmaster-tools)
[![npm downloads](https://img.shields.io/npm/dm/payload-plugin-webmaster-tools?logo=npm&color=cb3837)](https://www.npmjs.com/package/payload-plugin-webmaster-tools)
[![CI](https://github.com/CloudVpsLive/payload-plugins-webmaster-tools/actions/workflows/ci.yml/badge.svg)](https://github.com/CloudVpsLive/payload-plugins-webmaster-tools/actions/workflows/ci.yml)
[![Payload 3 | 4 beta](https://img.shields.io/badge/Payload-3%20%7C%204%20beta-000000)](#compatibility)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[![GitHub](https://img.shields.io/badge/GitHub-Source_code-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/CloudVpsLive/payload-plugins-webmaster-tools)
[![Website](https://img.shields.io/badge/Website-cloudvps.live-2563eb?style=for-the-badge)](https://cloudvps.live)
[![Reddit](https://img.shields.io/badge/Reddit-Join_r%2Fcloudvps__live-FF4500?style=for-the-badge&logo=reddit&logoColor=white)](https://www.reddit.com/r/cloudvps_live/)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-Support-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/cloudvps)

Verify your site with search engines and add analytics to it, straight from the [Payload CMS](https://payloadcms.com) admin panel. Paste the code, save, and your site picks it up.

## Features

| Collection | Group | What it does |
| --- | --- | --- |
| `webmaster-tools` | Webmaster Tools | Site verification tags for Google Search Console and Bing Webmaster Tools. |
| `analytics` | Webmaster Tools | Google Analytics 4 (`G-...`) and Google Tag Manager (`GTM-...`) IDs, with optional Consent Mode v2. |
| `analytics-consent` (global) | Webmaster Tools | **Consent**: turn on Consent Mode v2 and choose which consents to grant, without writing code. |

- Add as many entries as you need. Values are trimmed and de-duplicated, and you can paste the whole `<meta>` tag.
- Ready-made helpers for Next.js and React (including TanStack Start), and framework-agnostic helpers for everything else.
- Only admin users can edit the values by default, and admin accounts are protected from API keys and from users of other auth collections.

## Compatibility

| | Supported | Tested with |
| --- | --- | --- |
| Payload 3 | `^3.96.0` | 3.96.0 + Next.js 16.4.6 |
| Payload 4 | `^4.0.0-beta.14` | 4.0.0-beta.14 + TanStack Start 1.170.1, Vite 8.4.4 |
| Node.js | `^22.23.5 \|\| ^24.22.3 \|\| >=26.13.1` | 24 |
| Database | Any Payload adapter in principle | SQLite |

Notes on the Payload 4 range: `4.0.0` canary and internal builds match it by semver but are not tested, and prereleases of later versions (such as `4.1.0-beta.0`) do not match it.

## Installation

> Upgrading from 1.0.0? Read the [changelog](CHANGELOG.md#upgrading-from-100) first: default permissions have changed.

### 1. Add the package

```sh
pnpm add payload-plugin-webmaster-tools
# or: npm install payload-plugin-webmaster-tools
# or: yarn add payload-plugin-webmaster-tools
```

To try a build that is not on npm yet, install the tarball instead (see [Testing a local build](#testing-a-local-build)):

```sh
pnpm add ./payload-plugin-webmaster-tools-<version>.tgz
```

### 2. Register the plugin

In `payload.config.ts`. Keep it **after** any plugin that adds auth collections:

```ts
import { buildConfig } from 'payload'
import { payloadPluginWebmasterTools } from 'payload-plugin-webmaster-tools'

export default buildConfig({
  // ...
  admin: {
    user: 'users', // the collection whose users are allowed to edit the tags
  },
  plugins: [payloadPluginWebmasterTools()],
})
```

If your app already has a collection called `analytics` or `webmaster-tools`, choose other slugs:

```ts
payloadPluginWebmasterTools({ slugs: { analytics: 'site-analytics' } })
```

### 3. Create the database tables

The plugin adds two collections and one global, so the schema changes.

- **Development** with schema push (Payload's default for SQLite and Postgres): restart the dev server.
- **Production** with SQLite or Postgres: create a migration, commit it, and run it as part of the deploy.

  ```sh
  pnpm payload migrate:create webmaster-tools
  pnpm payload migrate
  ```

- **MongoDB:** nothing to do.

### 4. Regenerate your types

```sh
pnpm payload generate:types
```

The admin screens of the plugin include a code preview component, so regenerate the admin import map too (also after upgrading the plugin):

```sh
pnpm payload generate:importmap
```

### 5. Add the tags to your frontend

Pick your framework: [Next.js](#nextjs), [TanStack Start](#tanstack-start) or [anything else](#any-other-framework).

### 6. Add your codes and check the result

1. Sign in to the admin panel as an admin user.
2. Under **Webmaster Tools**, create an entry for each verification code, measurement ID (`G-...`) or Tag Manager container ID (`GTM-...`).
3. Open your site and view the page source. You should see `google-site-verification`, `msvalidate.01`, `googletagmanager.com/gtag/js` and/or `googletagmanager.com/gtm.js`, depending on what you added.
4. Click **Verify** in Search Console or Bing Webmaster Tools.

If your pages are prerendered or cached, read [Static or cached pages](#static-or-cached-pages) too, otherwise the tags will not appear until the next build.

## Frontend setup

### Next.js

```tsx
// app/(frontend)/layout.tsx
import config from '@payload-config'
import { getPayload } from 'payload'
import { getWebmasterMetadata } from 'payload-plugin-webmaster-tools'
import { AnalyticsScripts } from 'payload-plugin-webmaster-tools/rsc'

export async function generateMetadata() {
  const payload = await getPayload({ config })
  return { ...(await getWebmasterMetadata(payload)) }
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const payload = await getPayload({ config })

  return (
    <html lang="en">
      <head>
        <AnalyticsScripts payload={payload} />
      </head>
      <body>{children}</body>
    </html>
  )
}
```

### TanStack Start

Read the values in a server function and render `<WebmasterHead>` inside `<head>`:

```tsx
// src/routes/__root.tsx
import config from '@payload-config'
import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getPayload } from 'payload'
import { getTrackingData } from 'payload-plugin-webmaster-tools'
import { WebmasterHead } from 'payload-plugin-webmaster-tools/react'

const loadWebmasterHead = createServerFn().handler(async () =>
  getTrackingData(await getPayload({ config })),
)

export const Route = createRootRoute({
  loader: () => loadWebmasterHead(),
  component: Root,
})

function Root() {
  const data = Route.useLoaderData()

  return (
    <html lang="en">
      <head>
        <HeadContent />
        <WebmasterHead data={data} />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
```

`@payload-config` must resolve to your Payload config, and Payload should stay external in the SSR build. In `vite.config`:

```ts
resolve: { alias: { '@payload-config': path.resolve('payload.config.ts') } },
ssr: { external: ['payload', '@payloadcms/db-sqlite'] }, // use your database adapter
```

> Do not pass the verification tags to the route's `head()` option: TanStack Router deduplicates meta tags by `name`, so only one code per search engine would be rendered.

### Any other framework

Two server-side helpers, neither tied to a framework:

```ts
import { getTrackingData, getTrackingTags } from 'payload-plugin-webmaster-tools'

const data = await getTrackingData(payload)
// {
//   verifications: [{ service: 'google', code: 'AbC123' }, { service: 'bing', code: '0123ABCD' }],
//   analyticsIds: ['G-XXXXXXXXXX'],
// }

const tags = await getTrackingTags(payload)
// {
//   meta: [{ name: 'google-site-verification', content: 'AbC123' }, { name: 'msvalidate.01', content: '0123ABCD' }],
//   scripts: [{ async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX' }, { children: '...' }],
// }
```

Render each item of `meta` as a `<meta>` and each item of `scripts` as a `<script>` (`children` is the inline code), in order. Escape attribute values with your templating engine.

Both helpers read with `overrideAccess: true`, so they work for anonymous visitors. If a query fails they log the error and return no values for that collection instead of throwing.

## Access control

These values decide who can claim your site in Search Console and where your traffic data goes. Defaults:

| Request made by | Create / update / delete |
| --- | --- |
| User of the admin auth collection (`admin.user`), normal session | Allowed |
| User of any other auth collection | Denied |
| Any request authenticated with an API key | Denied |
| Anonymous | Denied |

`read` through REST and GraphQL uses Payload's default access. On auth collections with `useAPIKey`, the plugin also blocks API keys from calling `refresh-token`, which would otherwise hand them a normal session token when `useSessions` is `false`.

To use your own rules, pass `access`. `isAdminSession` is exported so you can build on the default:

```ts
import { isAdminSession, payloadPluginWebmasterTools } from 'payload-plugin-webmaster-tools'

const adminsOnly = ({ req }) => isAdminSession({ req }) && req.user?.role === 'admin'

payloadPluginWebmasterTools({
  access: { create: adminsOnly, update: adminsOnly, delete: adminsOnly },
})
```

### Protection of admin accounts

Whoever can change an admin's password can become that admin, and then edit anything. Payload's default access on an auth collection may allow this to an API key, and on Payload 3 also to a user of any other auth collection.

For this reason the plugin rejects, with `403`, any REST or GraphQL request that tries to **create, update or delete a user of the admin collection** when it is authenticated:

- with an API key (of any collection, including an admin's own key), or
- as a user of another auth collection.

It runs in addition to your own access rules. Admin users signed in normally, anonymous flows such as password reset, and server code calling the Local API with `overrideAccess: true` are not affected.

If you have an integration that must manage admin users with an API key, turn it off and write your own rules:

```ts
payloadPluginWebmasterTools({ protectAdminUsers: false })
```

## Consent and GDPR

By default gtag.js and Tag Manager containers load immediately. If your visitors need to consent first, you have two options.

**Google Consent Mode v2.** Pass `consentMode` to start with every storage type denied:

```tsx
<AnalyticsScripts consentMode payload={payload} />   // Next.js
<WebmasterHead consentMode data={data} />            // React, TanStack Start
await getTrackingTags(payload, { consentMode: true }) // any framework
```

> **Note:** with `consentMode`, a Tag Manager container (`GTM-...`) is loaded only after the `denied` default has been set. It does **not** wait for the visitor to accept: the container loads, with every storage type denied until you grant it.

#### Manual consent from the admin panel (no cookie banner needed)

If your site has no cookie banner yet and you still want Analytics to measure, open **Webmaster Tools → Consent** in the admin panel:

1. Tick **Manage consent manually**. Consent Mode v2 is now on, with every consent `denied`.
2. Tick the consents you want to grant: **Analytics storage**, **Ad storage**, **Ad user data**, **Ad personalization**.
3. Save.

The plugin composes the `update` call from your choices and renders it right after the default, before `config` and before Tag Manager loads. For example, with only **Analytics storage** ticked:

```js
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
})
gtag('consent', 'update', {
  analytics_storage: 'granted',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
})
```

| Manage consent manually | Consents ticked | What the page does |
| --- | --- | --- |
| Off (default) | ignored | No consent calls, unless you pass `consentMode` in code. Analytics behaves as it did before. |
| On | none | Everything `denied`. No `update` is rendered. |
| On | one or more | Everything `denied` by default, then an `update` that grants the ticked ones. |

Good to know:

- You do not need the `consentMode` prop for this: the setting is read by `<AnalyticsScripts>`, `getTrackingData` (then used by `<WebmasterHead>`) and `getTrackingTags`.
- If the setting cannot be read from the database, the page is rendered with everything `denied`, and the error is logged.
- Only admin users can change it. Cached or prerendered pages need to be regenerated; `onChange` fires when you save.
- **A consent granted here applies to every visitor, without asking them.** Where the law requires prior consent (for example GDPR in the EU), this is not a substitute for a cookie banner.
- **Untick the consents when you add a cookie banner.** Otherwise every page load starts as `granted`, including for visitors who refused, until your banner re-applies their choice.

#### How to grant consent

If you do have a cookie banner, call `gtag('consent', 'update', ...)` from it. `gtag` is already defined globally by the plugin's script.

| Key | Grants |
| --- | --- |
| `analytics_storage` | Analytics cookies (for example GA4) |
| `ad_storage` | Advertising cookies |
| `ad_user_data` | Sending user data to Google for advertising |
| `ad_personalization` | Personalized advertising (remarketing) |

```js
// "Accept all"
gtag('consent', 'update', {
  analytics_storage: 'granted',
  ad_storage: 'granted',
  ad_user_data: 'granted',
  ad_personalization: 'granted',
})

// "Analytics only"
gtag('consent', 'update', { analytics_storage: 'granted' })

// "Reject all", or consent withdrawn
gtag('consent', 'update', {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
})
```

The default is `denied` again on every full page load, so store the visitor's choice and re-apply it. A minimal React example:

```tsx
const KEY = 'analytics-consent'

function applyConsent(value: 'granted' | 'denied') {
  window.gtag?.('consent', 'update', { analytics_storage: value })
}

export function CookieBanner() {
  const [choice, setChoice] = useState<null | string>('unknown')

  useEffect(() => {
    const saved = localStorage.getItem(KEY)
    if (saved === 'granted' || saved === 'denied') applyConsent(saved)
    setChoice(saved)
  }, [])

  if (choice) return null

  const choose = (value: 'granted' | 'denied') => {
    localStorage.setItem(KEY, value)
    applyConsent(value)
    setChoice(value)
  }

  return (
    <div role="dialog" aria-label="Cookie consent">
      <p>May we use analytics cookies?</p>
      <button onClick={() => choose('denied')}>Reject</button>
      <button onClick={() => choose('granted')}>Accept</button>
    </div>
  )
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}
```

The example imports `useState` and `useEffect` from `react` and covers analytics only. If your container runs advertising tags, ask for and update the three `ad_*` keys too. You also need a way for visitors to change their choice later.

**Load nothing before consent.** Consent Mode still loads Google's script. If that is not acceptable for you, render the component only after consent has been given, for example:

```tsx
<WebmasterHead data={hasConsent ? data : { ...data, analyticsIds: [] }} />
```

This is technical documentation, not legal advice.

## Options

All options are optional.

| Option | Type | Description |
| --- | --- | --- |
| `access` | `{ create, read, update, delete }` | Overrides the default access rules, key by key, for both collections. |
| `onChange` | `({ collection, operation, req }) => void \| Promise<void>` | Runs after an entry is created, updated or deleted. |
| `slugs` | `{ webmasterTools?: string, analytics?: string, consent?: string }` | Custom slugs for the two collections and the Consent global. The helpers follow them. |
| `overrides` | `{ webmasterTools?: fn, analytics?: fn }` | Each function receives the collection config and returns the final one. |
| `protectAdminUsers` | `boolean` | Default `true`. See [Protection of admin accounts](#protection-of-admin-accounts). |
| `disabled` | `boolean` | Keeps the collections (and the schema), but renders nothing and installs no hooks. |

## Static or cached pages

If your pages are prerendered or cached, use `onChange` to purge them:

```ts
payloadPluginWebmasterTools({
  onChange: async ({ collection, operation }) => {
    await purgeMySite() // revalidatePath, a CDN purge, a deploy hook...
  },
})
```

It runs once per document. An error thrown by the callback is logged and does not fail the save. It runs inside the Payload operation, so with a transactional database it can run before the commit: if your purge immediately re-reads the data, defer or queue it.

## Documentation

- [Changelog](CHANGELOG.md)
- [Webmaster Tools](docs/webmaster-tools/index.md)
  - [Google Search Console](docs/webmaster-tools/google-search-console.md)
  - [Bing Webmaster Tools](docs/webmaster-tools/bing-webmaster-tools.md)
- [Analytics](docs/analytics/index.md)
  - [Google Analytics](docs/analytics/google-analytics.md)

## Development

```sh
pnpm install
pnpm dev        # dev app on SQLite, sign in with dev@payloadcms.com / test
pnpm test:int   # integration tests, on Payload 3
```

If you change the structure of an existing collection and the schema push fails, stop the dev server and delete `dev.db`.

### Testing a local build

```sh
pnpm clean      # the build does not empty dist/, so stale files would be packed
pnpm build
pnpm pack
```

Install the resulting `.tgz` in a real app and check the page source there. Run the same `clean` and `build` before `pnpm publish`.

## Contributing

Issues and pull requests are welcome. Questions and feedback: [r/cloudvps_live](https://www.reddit.com/r/cloudvps_live/). A new verification service needs one option in the `service` select, its meta name in `src/tags.ts`, and, for Next.js, its key in `src/getWebmasterMetadata.ts`.

## License

MIT, free to use in personal and commercial projects.

---

Made with care by [cloudvps.live](https://cloudvps.live).
