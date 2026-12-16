# Webmaster Tools

The `webmaster-tools` collection stores the **site verification tags** that search engines ask you to add to your site's `<head>`.

It lives in the **Webmaster Tools** group of the admin sidebar.

## Fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `service` | select | yes | The search engine. Defaults to Google Search Console. |
| `verificationCode` | text | yes | The value of the `content` attribute of the meta tag. If you paste the whole tag, the value is extracted on save. Letters, numbers, `-` and `_` only. |

Create one entry per property. You can add as many as you need.

## Supported services

| Service | Output | Guide |
| --- | --- | --- |
| Google Search Console | `<meta name="google-site-verification" content="...">` | [Google Search Console](google-search-console.md) |
| Bing Webmaster Tools | `<meta name="msvalidate.01" content="...">` | [Bing Webmaster Tools](bing-webmaster-tools.md) |

More services (for example Yandex) can be added as new options of the `service` select.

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

Without Next.js, use `getTrackingData` with `<WebmasterHead>`, or `getTrackingTags`: see [Frontend setup](../../README.md#frontend-setup).

## Who can edit

By default only users of the admin auth collection, signed in without an API key. See [Access control](../../README.md#access-control).

## Back to

[Main README](../../README.md)
