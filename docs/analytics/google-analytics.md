# Google Analytics

Add [Google Analytics 4](https://analytics.google.com) to your site with a measurement ID.

## 1. Get the measurement ID

1. Open Google Analytics and go to **Admin → Data streams**.
2. Select your **Web** stream (or create one for your site URL).
3. Copy the **Measurement ID**. It looks like `G-XXXXXXXXXX`.

## 2. Save it in Payload

1. In the admin panel, open **Webmaster Tools → Analytics** and click **Create New**.
2. Set **Service** to **Google Analytics**.
3. Paste the ID in **Tracking ID**.
4. Save.

The ID must match the format `G-` followed by uppercase letters and numbers. Anything else is rejected. Old Universal Analytics IDs (`UA-...`) are not supported.

## 3. Load the script on your site

Add the component to your layout, as described in the [Analytics overview](index.md#loading-the-scripts).

The component renders:

```html
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX');
</script>
```

## 4. Check that it works

Open your site, then look at **Reports → Realtime** in Google Analytics. Your visit should appear within a minute or so.

## Multiple IDs

If you create more than one entry, every distinct ID gets its own `gtag('config', ...)` call and the script is loaded once. The same ID saved twice is rendered once.

## Privacy and consent

Google Analytics sets cookies. Depending on where your visitors are, you may need a consent banner before loading analytics. The plugin can start Google Consent Mode v2 with everything denied (`consentMode`), but the banner and the consent update are up to your site. See [Consent and GDPR](../../README.md#consent-and-gdpr).

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Nothing in Realtime | View the page source and look for `googletagmanager.com/gtag/js`. If it is missing, `AnalyticsScripts` is not in the layout. |
| Ad blockers | Browser extensions can block the script, so your own visits may not be counted. Test in a clean browser profile. |
| "Enter a valid measurement ID" on save | The ID does not match `G-XXXXXXXXXX`. Copy it again from the data stream. |

## Back to

[Analytics](index.md) · [Main README](../../README.md)
