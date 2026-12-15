# Payload Plugin Webmaster Tools

**By [cloudvps.live](https://cloudvps.live)** · Free and open source · MIT license

Verify your site with search engines and add analytics to it, straight from the [Payload CMS](https://payloadcms.com) admin panel. No code changes needed to add or rotate a tag: paste the code, save, and your site picks it up.

## Features

| Collection | Group | What it does |
| --- | --- | --- |
| `webmaster-tools` | Webmaster Tools | Site verification tags (Google Search Console for now). |
| `analytics` | Webmaster Tools | Analytics tracking IDs (Google Analytics 4 for now). |

- Pick a service from a preset list, paste your code, done.
- Add as many entries as you need, for example several Search Console properties.
- Two small helpers expose the saved values to your Next.js frontend.

## Requirements

- Payload `^3.96.0`
- A Next.js frontend that reads from Payload (the standard Payload 3 setup)

## Installation

```sh
pnpm add payload-plugin-webmaster-tools
```

Register the plugin in `payload.config.ts`:

```ts
import { buildConfig } from 'payload'
import { payloadPluginWebmasterTools } from 'payload-plugin-webmaster-tools'

export default buildConfig({
  // ...
  plugins: [payloadPluginWebmasterTools({})],
})
```

Start Payload and you will find **Webmaster Tools → Webmaster Tools** and **Webmaster Tools → Analytics** in the admin sidebar.

> The plugin adds collections, so your database schema changes. If you use migrations, generate one after installing.

## Quick start

1. Open the admin panel and create an entry in **Webmaster Tools** with your Google verification code.
2. Create an entry in **Analytics** with your Google Analytics measurement ID.
3. Use the helpers in your frontend layout:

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

## Documentation

- [Webmaster Tools](docs/webmaster-tools/index.md)
  - [Google Search Console](docs/webmaster-tools/google-search-console.md)
- [Analytics](docs/analytics/index.md)
  - [Google Analytics](docs/analytics/google-analytics.md)

## Development

```sh
pnpm install
pnpm dev
```

The dev app runs on SQLite (`dev.db` in the project root, git-ignored). Sign in with `dev@payloadcms.com` / `test`.

If you change the structure of an existing collection and the schema push fails, stop the dev server and delete `dev.db`.

## Contributing

Issues and pull requests are welcome. New services should follow the existing pattern: one new option in the collection's `service` select, plus the matching output in the helper.

## License

MIT, free to use in personal and commercial projects.

---

Made with care by [cloudvps.live](https://cloudvps.live).
