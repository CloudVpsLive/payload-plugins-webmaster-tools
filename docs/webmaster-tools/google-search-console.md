# Google Search Console

Verify your site in [Google Search Console](https://search.google.com/search-console) with the **HTML tag** method.

## 1. Get the code from Google

1. Open Google Search Console and choose **Add property**.
2. Select **URL prefix** and enter your site URL (for example `https://example.com`).
3. Under **Other verification methods**, choose **HTML tag**.
4. Google shows a tag like this:

```html
<meta name="google-site-verification" content="AbC123_exampleCode" />
```

Copy only the value of `content`: `AbC123_exampleCode`.

> If you paste the whole tag, the `content` value is extracted on save.

## 2. Save it in Payload

1. In the admin panel, open **Webmaster Tools → Webmaster Tools** and click **Create New**.
2. Set **Service** to **Google Search Console**.
3. Paste the code in **Verification code**.
4. Save.

## 3. Make sure your site outputs it

Your layout must use the helper described in the [Webmaster Tools overview](index.md#publishing-the-tags). Once it does, the page contains:

```html
<meta name="google-site-verification" content="AbC123_exampleCode" />
```

You can check it by viewing the source of your home page.

## 4. Verify in Google

Go back to Google Search Console and click **Verify**.

## Multiple properties

Create one entry per code. If your site has several properties (for example, different URL prefixes), each code is rendered as its own meta tag.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Google cannot find the tag | Check the page source. If the tag is missing, none of the [frontend helpers](../../README.md#frontend-setup) is used in the layout that renders the home page. |
| "Enter a valid verification code" on save | Copy the code or the tag again from Google. A code contains only letters, numbers, `-` and `_`. |
| Domain property (DNS verification) | Not supported. DNS records are configured at your domain provider. Use a URL prefix property instead. |
| Keep the tag in place | Do not delete the entry after verifying. Google re-checks it periodically. |

## Back to

[Webmaster Tools](index.md) · [Main README](../../README.md)
