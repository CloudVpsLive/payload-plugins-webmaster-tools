# Analytics

The `analytics` collection stores the **tracking IDs** of your analytics services and lets your frontend load the matching scripts.

It lives in the **Webmaster Tools** group of the admin sidebar.

## Fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `service` | select | yes | The analytics service. Defaults to Google Analytics. |
| `trackingId` | text | yes | A GA4 measurement ID (`G-XXXXXXXXXX`) or a Tag Manager container ID (`GTM-XXXXXXX`). The prefix decides which script is loaded. Validated on save. |

Create one entry per ID. You can add as many as you need.

## Supported services

| Service | Output | Guide |
| --- | --- | --- |
| Google Analytics (GA4) | `gtag.js` script | [Google Analytics](google-analytics.md) |
| Google Tag Manager | `gtm.js` script | [Google Tag Manager](google-analytics.md#google-tag-manager) |

## Loading the scripts

Analytics needs a script, not just a meta tag, so the plugin exports a server component:

```tsx
import { AnalyticsScripts } from 'payload-plugin-webmaster-tools/rsc'
```

Add it to the `<head>` of your layout:

```tsx
const payload = await getPayload({ config })

<head>
  <AnalyticsScripts payload={payload} />
</head>
```

If there are no entries, the component renders nothing.

Without Next.js, `<WebmasterHead>` and `getTrackingTags` provide the same scripts: see [Frontend setup](../../README.md#frontend-setup). For Consent Mode v2, see [Consent and GDPR](../../README.md#consent-and-gdpr).

## Consent

The plugin also adds a **Consent** entry (global `analytics-consent`) to the same menu group, to turn on Consent Mode v2 and grant consents manually. See [Manual consent from the admin panel](../../README.md#manual-consent-from-the-admin-panel-no-cookie-banner-needed).

## Who can edit

By default only users of the admin auth collection, signed in without an API key. See [Access control](../../README.md#access-control).

## Safety

The tracking ID ends up inside an inline script. For this reason it is validated when you save it, and checked again before it is rendered. Anything that does not match the expected format is ignored.

## Back to

[Main README](../../README.md)
