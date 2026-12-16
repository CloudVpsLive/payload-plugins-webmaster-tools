# Bing Webmaster Tools

Verify your site in [Bing Webmaster Tools](https://www.bing.com/webmasters) with the **HTML meta tag** method.

## 1. Get the code from Bing

1. Open Bing Webmaster Tools and add your site URL (for example `https://example.com`).
2. Among the verification methods, choose **HTML Meta Tag**.
3. Bing shows a tag like this:

```html
<meta name="msvalidate.01" content="0123456789ABCDEF0123456789ABCDEF" />
```

## 2. Save it in Payload

1. In the admin panel, open **Webmaster Tools → Webmaster Tools** and click **Create New**.
2. Set **Service** to **Bing Webmaster Tools**.
3. Paste the code in **Verification code**. You can paste the value of `content` or the whole tag: the value is extracted on save.
4. Save.

## 3. Make sure your site outputs it

Your frontend must use one of the helpers described in the [main README](../../README.md#frontend-setup). Once it does, the page contains:

```html
<meta name="msvalidate.01" content="0123456789ABCDEF0123456789ABCDEF" />
```

If you already set up Google Search Console with this plugin, no frontend change is needed.

## 4. Verify in Bing

Go back to Bing Webmaster Tools and click **Verify**.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Bing cannot find the tag | View the page source and search for `msvalidate.01`. If it is missing, check that **Service** is set to Bing and that no cached or prerendered copy of the page is being served. |
| The tag is named `google-site-verification` | The entry was saved with **Service** left on the default. Change it to **Bing Webmaster Tools**. |
| "Enter a valid verification code" on save | Copy the code or the tag again from Bing. A code contains only letters, numbers, `-` and `_`. |

## Back to

[Webmaster Tools](index.md) · [Main README](../../README.md)
