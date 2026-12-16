# TODO

## Cookie banner integration

Today consent can be granted in two ways: manually from the admin panel (**Webmaster Tools → Consent**, same value for every visitor) or by the host app calling `gtag('consent', 'update', ...)` from its own banner. The goal is a banner that ships with the plugin and collects consent per visitor.

- [ ] `<CookieBanner>` React component, exported from `payload-plugin-webmaster-tools/react`
- [ ] Banner settings in the admin panel: enable/disable, texts, privacy policy link, position
- [ ] Localized texts (at least Italian and English)
- [ ] Accept all, Reject all (same prominence as Accept) and per-category choice
- [ ] Map the categories to the four Consent Mode v2 keys: `analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`
- [ ] Store the visitor's choice with a timestamp and a version, and ask again when it expires or the categories change
- [ ] Re-apply the stored choice **before** `gtag('config', ...)` and before `gtm.js` is requested, on every page load
- [ ] A visitor's choice must take precedence over the manual grants from the admin panel; decide whether enabling the banner disables the manual grants altogether
- [ ] "Cookie settings" link or button to change or withdraw consent later
- [ ] Optional mode that loads no Google script at all until consent is given
- [ ] Support for external CMPs (for example iubenda, Cookiebot) as an alternative to the built-in banner
- [ ] CSP nonce support for the inline scripts
- [ ] Browser end-to-end tests: first visit, accept, reject, reload, withdraw, on Next.js and TanStack Start
- [ ] Documentation and migration notes
