# Webmaster Tools

The `webmaster-tools` collection stores the **site verification tags** that search engines ask you to add to your site's `<head>`.

It lives in the **Webmaster Tools** group of the admin sidebar.

## Fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `service` | select | yes | The search engine. Defaults to Google Search Console. |
| `verificationCode` | text | yes | The value of the `content` attribute of the meta tag (not the whole tag). |

Create one entry per property. You can add as many as you need.

## Supported services

| Service | Output | Guide |
| --- | --- | --- |
| Google Search Console | `<meta name="google-site-verification" content="...">` | [Google Search Console](google-search-console.md) |

More services (for example Bing and Yandex) can be added as new options of the `service` select.

## Publishing the tags

Payload cannot write into your frontend's `<head>` by itself, so the plugin exports a helper for Next.js:

```ts
import { getWebmasterMetadata } from 'payload-plugin-webmaster-tools'
```

`getWebmasterMetadata(payload)` returns an object you spread into the metadata returned by `generateMetadata`. Next.js turns it into the meta tags.

```ts
export async function generateMetadata() {
  const payload = await getPayload({ config })
  return { ...(await getWebmasterMetadata(payload)) }
}
```

If you already return other metadata (title, description), merge it:

```ts
return {
  title: 'My site',
  ...(await getWebmasterMetadata(payload)),
}
```

## Back to

[Main README](../../README.md)
