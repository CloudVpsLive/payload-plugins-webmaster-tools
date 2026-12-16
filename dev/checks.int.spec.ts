/**
 * Eseguibile sia su Payload 3 sia su Payload 4: tutte le scritture di setup passano
 * `overrideAccess: true` esplicito, perché in Payload 4 la Local API applica i permessi.
 */
import type { CollectionSlug, Config, Payload, SanitizedConfig } from 'payload'

import { sqliteAdapter } from '@payloadcms/db-sqlite'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { buildConfig, getPayload, handleEndpoints } from 'payload'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import vm from 'vm'

import { AnalyticsScripts } from '../src/components/AnalyticsScripts.js'
import { WebmasterHead } from '../src/exports/react.js'
import {
  getTrackingData,
  getTrackingTags,
  getWebmasterMetadata,
  payloadPluginWebmasterTools,
} from '../src/index.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'webmaster-tools-checks-'))
const instances: Payload[] = []
let counter = 0

const boot = async (
  options: Parameters<typeof payloadPluginWebmasterTools>[0] = {},
  collections: NonNullable<Config['collections']> = [],
) => {
  const key = `checks-${++counter}`
  const config = await buildConfig({
    admin: { user: 'users' },
    collections: [{ slug: 'users', auth: true, fields: [] }, ...collections],
    db: sqliteAdapter({ client: { url: `file:${path.join(dir, `${key}.db`)}` }, push: true }),
    plugins: [payloadPluginWebmasterTools(options)],
    secret: 'test-secret',
    telemetry: false,
  })
  const payload = await getPayload({ config, key })
  instances.push(payload)
  return { config, key, payload }
}

const create = (payload: Payload, collection: string, data: object) =>
  payload.create({
    collection: collection as CollectionSlug,
    data: data as never,
    overrideAccess: true,
  }) as unknown as Promise<{ id: number } & Record<string, unknown>>

/** Scrive saltando hook e validazione, come un record salvato dalla 1.0.0 */
const createLegacy = (payload: Payload, collection: string, data: object) =>
  payload.db.create({ collection: collection as CollectionSlug, data: data as never })

const clear = async (payload: Payload) => {
  for (const collection of ['webmaster-tools', 'analytics']) {
    await payload.delete({
      collection: collection as CollectionSlug,
      overrideAccess: true,
      where: { id: { exists: true } },
    })
  }
}

let main: { config: SanitizedConfig; key: string; payload: Payload }

beforeAll(async () => {
  main = await boot()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await clear(main.payload)
})

afterAll(async () => {
  await Promise.all(instances.map((payload) => payload.destroy()))
  try {
    fs.rmSync(dir, { force: true, recursive: true })
  } catch {
    // Windows può tenere aperti i file SQLite ancora per un attimo
  }
})

describe('#1 access defaults', () => {
  test.each(['create', 'update', 'delete'] as const)(
    'passing `%s: undefined` does not remove the restrictive default',
    async (operation) => {
      const { payload } = await boot({ access: { [operation]: undefined } })
      for (const slug of ['webmaster-tools', 'analytics']) {
        const access = payload.collections[slug as CollectionSlug].config.access[operation]
        const req = { payload, user: { id: 1, collection: 'members' } }
        expect(await access({ req } as never)).toBe(false)
      }
    },
  )
})

describe('#2 server-side reads', () => {
  test('getWebmasterMetadata works without a user', async () => {
    await create(main.payload, 'webmaster-tools', { verificationCode: 'abc' })
    expect(await getWebmasterMetadata(main.payload)).toEqual({
      verification: { google: ['abc'] },
    })
  })

  test('AnalyticsScripts works without a user', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    const html = renderToStaticMarkup(await AnalyticsScripts({ payload: main.payload }))
    expect(html).toContain("gtag('config','G-ABC123');")
  })

  test('every read passes overrideAccess: true explicitly', async () => {
    const find = vi.spyOn(main.payload, 'find')
    await getTrackingData(main.payload)
    expect(find).toHaveBeenCalledTimes(2)
    for (const [args] of find.mock.calls) {
      expect(args.overrideAccess).toBe(true)
    }
  })
})

describe('#4 framework-agnostic helpers', () => {
  test('getTrackingData', async () => {
    await create(main.payload, 'webmaster-tools', { verificationCode: 'abc' })
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    expect(await getTrackingData(main.payload)).toEqual({
      analyticsIds: ['G-ABC123'],
      verifications: [{ code: 'abc', service: 'google' }],
    })
  })

  test('getTrackingTags', async () => {
    await create(main.payload, 'webmaster-tools', { verificationCode: 'abc' })
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    expect(await getTrackingTags(main.payload)).toEqual({
      meta: [{ name: 'google-site-verification', content: 'abc' }],
      scripts: [
        { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-ABC123' },
        {
          children:
            "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-ABC123');",
        },
      ],
    })
  })

  test('empty collections give empty tags', async () => {
    expect(await getTrackingTags(main.payload)).toEqual({ meta: [], scripts: [] })
    expect(await getWebmasterMetadata(main.payload)).toEqual({ verification: {} })
    expect(await AnalyticsScripts({ payload: main.payload })).toBeNull()
  })
})

describe('#5 trackingId trimming', () => {
  test('the value is stored trimmed', async () => {
    const doc = await create(main.payload, 'analytics', { trackingId: '  G-ABC123 ' })
    expect(doc.trackingId).toBe('G-ABC123')
  })

  test('an untrimmed value saved by 1.0.0 is still rendered', async () => {
    await createLegacy(main.payload, 'analytics', { service: 'google', trackingId: ' G-OLD1' })
    expect((await getTrackingData(main.payload)).analyticsIds).toEqual(['G-OLD1'])
  })
})

describe('#6 verificationCode', () => {
  test.each([
    ['  abc_DEF-123  ', 'abc_DEF-123'],
    ['<meta name="google-site-verification" content="abc_DEF-123" />', 'abc_DEF-123'],
    ["<meta content='abc_DEF-123' name='google-site-verification'>", 'abc_DEF-123'],
    ['  <META NAME="google-site-verification" CONTENT="abc_DEF-123">\n', 'abc_DEF-123'],
  ])('%j is stored as %j', async (input, expected) => {
    const doc = await create(main.payload, 'webmaster-tools', { verificationCode: input })
    expect(doc.verificationCode).toBe(expected)
  })

  test.each(['   ', 'two words', '<meta name="x">', '<script>alert(1)</script>', 'a"b'])(
    '%j is rejected',
    async (input) => {
      await expect(
        create(main.payload, 'webmaster-tools', { verificationCode: input }),
      ).rejects.toThrow(/verificationCode|Verification Code/)
    },
  )

  test('a whole tag saved by 1.0.0 is read as its content', async () => {
    await createLegacy(main.payload, 'webmaster-tools', {
      service: 'google',
      verificationCode: '<meta name="google-site-verification" content="old123" />',
    })
    expect((await getTrackingData(main.payload)).verifications).toEqual([
      { code: 'old123', service: 'google' },
    ])
  })
})

describe('#7 duplicates', () => {
  test('the same GA ID twice produces one config call', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-SAME' })
    await create(main.payload, 'analytics', { trackingId: ' G-SAME ' })
    const { scripts } = await getTrackingTags(main.payload)
    expect(JSON.stringify(scripts).match(/gtag\('config'/g)).toHaveLength(1)
  })

  test('the same verification code twice produces one meta', async () => {
    await create(main.payload, 'webmaster-tools', { verificationCode: 'same' })
    await create(main.payload, 'webmaster-tools', { verificationCode: 'same' })
    expect((await getTrackingTags(main.payload)).meta).toHaveLength(1)
  })
})

describe('#8 query failures', () => {
  test('both queries failing returns empty values and logs', async () => {
    vi.spyOn(main.payload, 'find').mockRejectedValue(new Error('db down'))
    const log = vi.spyOn(main.payload.logger, 'error').mockImplementation(() => undefined)
    expect(await getTrackingData(main.payload)).toEqual({ analyticsIds: [], verifications: [] })
    expect(await getWebmasterMetadata(main.payload)).toEqual({ verification: {} })
    expect(await AnalyticsScripts({ payload: main.payload })).toBeNull()
    expect(log).toHaveBeenCalled()
  })

  test('one failing query does not empty the other', async () => {
    await create(main.payload, 'webmaster-tools', { verificationCode: 'abc' })
    const original = main.payload.find.bind(main.payload)
    vi.spyOn(main.payload, 'find').mockImplementation(((args: Parameters<Payload['find']>[0]) =>
      String(args.collection) === 'analytics'
        ? Promise.reject(new Error('analytics down'))
        : original(args)) as Payload['find'])
    vi.spyOn(main.payload.logger, 'error').mockImplementation(() => undefined)
    expect(await getTrackingData(main.payload)).toEqual({
      analyticsIds: [],
      verifications: [{ code: 'abc', service: 'google' }],
    })
  })
})

describe('#9 plugin options', () => {
  test('custom slugs avoid a collision, and the helpers follow them', async () => {
    const { payload } = await boot({ slugs: { analytics: 'site-analytics' } }, [
      { slug: 'analytics', fields: [{ name: 'trackingId', type: 'text' }] },
    ])
    await create(payload, 'analytics', { trackingId: 'G-HOSTOWNED' })
    await create(payload, 'site-analytics', { trackingId: 'G-PLUGIN' })
    expect((await getTrackingData(payload)).analyticsIds).toEqual(['G-PLUGIN'])
  })

  test('a collision without a custom slug never reads the host collection', async () => {
    const payload = {
      config: { collections: [{ slug: 'analytics', fields: [] }] },
      find: vi.fn(),
    } as unknown as Payload
    expect((await getTrackingData(payload)).analyticsIds).toEqual([])
    expect(payload.find).not.toHaveBeenCalled()
  })

  test('overrides can change a collection', async () => {
    const { payload } = await boot({
      overrides: {
        analytics: (collection) => ({
          ...collection,
          admin: { ...collection.admin, group: 'Marketing' },
        }),
      },
    })
    expect(payload.collections['analytics' as CollectionSlug].config.admin.group).toBe('Marketing')
  })

  test('onChange is added to hooks supplied through overrides', async () => {
    const own = vi.fn()
    const onChange = vi.fn()
    const { payload } = await boot({
      onChange,
      overrides: {
        analytics: (collection) => ({ ...collection, hooks: { afterChange: [own] } }),
      },
    })
    await create(payload, 'analytics', { trackingId: 'G-HOOKS' })
    expect(own).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledOnce()
  })

  test('disabled keeps the schema, renders nothing and runs no callbacks', async () => {
    const onChange = vi.fn()
    const { payload } = await boot({ disabled: true, onChange })
    await create(payload, 'analytics', { trackingId: 'G-OFF' })
    await create(payload, 'webmaster-tools', { verificationCode: 'off' })
    expect(await getTrackingTags(payload)).toEqual({ meta: [], scripts: [] })
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('#10 Consent Mode v2', () => {
  const denied =
    "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'});"

  test('off by default', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    expect(JSON.stringify(await getTrackingTags(main.payload))).not.toContain('consent')
  })

  test('getTrackingTags sets the denied default before any config call', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    const { scripts } = await getTrackingTags(main.payload, { consentMode: true })
    const inline = scripts.map((s) => s.children ?? '').join('')
    expect(inline).toContain(denied)
    expect(inline.indexOf(denied)).toBeLessThan(inline.indexOf("gtag('js'"))
    // Lo snippet con il default deve precedere il caricamento di gtag.js
    expect(scripts[0].children).toContain(denied)
  })

  test('AnalyticsScripts supports it', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    const html = renderToStaticMarkup(
      await AnalyticsScripts({ consentMode: true, payload: main.payload }),
    )
    expect(html).toContain(denied)
  })

  test('WebmasterHead supports it', () => {
    const html = renderToStaticMarkup(
      createElement(WebmasterHead, {
        consentMode: true,
        data: { analyticsIds: ['G-ABC123'], verifications: [] },
      }),
    )
    expect(html).toContain(denied)
  })
})

describe('API key refresh on a non-admin auth collection', () => {
  test('cannot be exchanged for a session token', async () => {
    const { config, key, payload } = await boot({}, [
      { slug: 'bots', auth: { useAPIKey: true, useSessions: false }, fields: [] },
    ])
    const apiKey = '3b2f0c4e-6a51-4d8b-9a57-1f2e3d4c5b6a'
    await create(payload, 'bots', {
      apiKey,
      email: 'bot@example.com',
      enableAPIKey: true,
      password: 'test-password',
    })
    const response = await handleEndpoints({
      config,
      payloadInstanceCacheKey: key,
      request: new Request('http://localhost:3000/api/bots/refresh-token', {
        headers: { Authorization: `bots API-Key ${apiKey}` },
        method: 'POST',
      }),
    } as never)
    expect(response.status).toBe(403)
  })
})

describe('Bing Webmaster Tools', () => {
  const code = '0123456789ABCDEF0123456789ABCDEF'

  test('a Bing code is stored and returned', async () => {
    await create(main.payload, 'webmaster-tools', { service: 'bing', verificationCode: code })
    expect((await getTrackingData(main.payload)).verifications).toEqual([
      { code, service: 'bing' },
    ])
  })

  test('the whole msvalidate.01 tag can be pasted', async () => {
    const doc = await create(main.payload, 'webmaster-tools', {
      service: 'bing',
      verificationCode: `<meta name="msvalidate.01" content="${code}" />`,
    })
    expect(doc.verificationCode).toBe(code)
  })

  test('getTrackingTags uses the msvalidate.01 name', async () => {
    await create(main.payload, 'webmaster-tools', { service: 'bing', verificationCode: code })
    expect((await getTrackingTags(main.payload)).meta).toEqual([
      { name: 'msvalidate.01', content: code },
    ])
  })

  test('getWebmasterMetadata puts Bing under verification.other', async () => {
    await create(main.payload, 'webmaster-tools', { service: 'bing', verificationCode: code })
    expect(await getWebmasterMetadata(main.payload)).toEqual({
      verification: { other: { 'msvalidate.01': [code] } },
    })
  })

  test('Google and Bing coexist, even with the same code', async () => {
    await create(main.payload, 'webmaster-tools', { service: 'google', verificationCode: code })
    await create(main.payload, 'webmaster-tools', { service: 'bing', verificationCode: code })
    expect(await getWebmasterMetadata(main.payload)).toEqual({
      verification: { google: [code], other: { 'msvalidate.01': [code] } },
    })
  })

  test('WebmasterHead renders it', () => {
    const html = renderToStaticMarkup(
      createElement(WebmasterHead, {
        data: { analyticsIds: [], verifications: [{ code, service: 'bing' }] },
      }),
    )
    expect(html).toBe(`<meta content="${code}" name="msvalidate.01"/>`)
  })
})

describe('Google Tag Manager', () => {
  const id = 'GTM-KRCNGXKN'
  const src = `https://www.googletagmanager.com/gtm.js?id=${id}`
  const init =
    "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());"

  test('a container ID is accepted and stored trimmed', async () => {
    const doc = await create(main.payload, 'analytics', { trackingId: `  ${id} ` })
    expect(doc.trackingId).toBe(id)
  })

  test.each(['GTM-', 'GTM-abc', "GTM-X');alert(1)//", 'UA-12345-1'])(
    '%j is rejected',
    async (trackingId) => {
      await expect(create(main.payload, 'analytics', { trackingId })).rejects.toThrow()
    },
  )

  test('it loads gtm.js, without gtag.js and without a config call', async () => {
    await create(main.payload, 'analytics', { trackingId: id })
    expect((await getTrackingTags(main.payload)).scripts).toEqual([
      { async: true, src },
      { children: init },
    ])
  })

  test('GA4 and GTM together: each gets its own loader, config only for GA4', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    await create(main.payload, 'analytics', { trackingId: id })
    expect((await getTrackingTags(main.payload)).scripts).toEqual([
      { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-ABC123' },
      { async: true, src },
      { children: `${init}gtag('config','G-ABC123');` },
    ])
  })

  test('with consentMode, gtm.js is requested only after the denied default', async () => {
    await create(main.payload, 'analytics', { trackingId: id })
    const { scripts } = await getTrackingTags(main.payload, { consentMode: true })
    // Nessun <script src>: React lo sposterebbe in cima all'head, prima del default
    expect(scripts.filter((s) => s.src)).toEqual([])
    const inline = scripts.map((s) => s.children).join('')
    expect(inline).toContain(src)
    expect(inline.indexOf("gtag('consent','default'")).toBeGreaterThan(-1)
    expect(inline.indexOf("gtag('consent','default'")).toBeLessThan(inline.indexOf(src))
  })

  test('AnalyticsScripts renders it', async () => {
    await create(main.payload, 'analytics', { trackingId: id })
    const html = renderToStaticMarkup(await AnalyticsScripts({ payload: main.payload }))
    expect(html).toContain(`src="${src}"`)
    expect(html).not.toContain('gtag/js')
  })

  test('WebmasterHead renders it', () => {
    const html = renderToStaticMarkup(
      createElement(WebmasterHead, { data: { analyticsIds: [id], verifications: [] } }),
    )
    expect(html).toContain(`src="${src}"`)
    expect(html).not.toContain('gtag/js')
  })
})

describe('manual consent (admin)', () => {
  const slug = 'analytics-consent' as never
  const denied = {
    ad_personalization: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    analytics_storage: 'denied',
  }

  const save = (data: object, payload = main.payload) =>
    payload.updateGlobal({ slug, data: data as never, overrideAccess: true })

  /** Esegue gli script inline come farebbe il browser e restituisce il dataLayer */
  const run = (scripts: { children?: string }[]) => {
    const context: Record<string, unknown> = {
      document: { createElement: () => ({}), head: { appendChild: () => undefined } },
    }
    context.window = context
    vm.runInNewContext(scripts.map((s) => s.children ?? '').join('\n'), context)
    const calls = (context.dataLayer ?? []) as ArrayLike<unknown>[]
    return JSON.parse(JSON.stringify(calls.map((args) => Array.from(args)))) as unknown[][]
  }

  afterEach(async () => {
    await save({
      ad_personalization: false,
      ad_storage: false,
      ad_user_data: false,
      analytics_storage: false,
      enabled: false,
    })
  })

  test('everything is off and denied by default', async () => {
    const { payload } = await boot()
    expect(await payload.findGlobal({ slug, overrideAccess: true })).toMatchObject({
      ad_personalization: false,
      ad_storage: false,
      ad_user_data: false,
      analytics_storage: false,
      enabled: false,
    })
  })

  test('switched off: output is unchanged, no consent calls, even if boxes are ticked', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    await save({ analytics_storage: true, enabled: false })
    expect(await getTrackingData(main.payload)).toEqual({
      analyticsIds: ['G-ABC123'],
      verifications: [],
    })
    expect(JSON.stringify(await getTrackingTags(main.payload))).not.toContain('consent')
  })

  test('switched on with nothing ticked: denied default and no update', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    await save({ enabled: true })
    const calls = run((await getTrackingTags(main.payload)).scripts)
    expect(calls.filter((c) => c[0] === 'consent')).toEqual([['consent', 'default', denied]])
  })

  test.each([
    ['analytics_storage'],
    ['ad_storage'],
    ['ad_user_data'],
    ['ad_personalization'],
  ])('only %s ticked: only that key is granted', async (key) => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    await save({ enabled: true, [key]: true })
    const calls = run((await getTrackingTags(main.payload)).scripts)
    expect(calls.filter((c) => c[0] === 'consent')).toEqual([
      ['consent', 'default', denied],
      ['consent', 'update', { ...denied, [key]: 'granted' }],
    ])
  })

  test('the update comes after the default and before js and config', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    await save({ analytics_storage: true, enabled: true })
    const calls = run((await getTrackingTags(main.payload)).scripts)
    expect(calls.map((c) => c[0] === 'js' ? ['js', 'date'] : c.slice(0, 2))).toEqual([
      ['consent', 'default'],
      ['consent', 'update'],
      ['js', 'date'],
      ['config', 'G-ABC123'],
    ])
  })

  test('the update comes before gtm.js is requested', async () => {
    await create(main.payload, 'analytics', { trackingId: 'GTM-KRCNGXKN' })
    await save({ analytics_storage: true, enabled: true })
    const { scripts } = await getTrackingTags(main.payload)
    expect(scripts.filter((s) => s.src)).toEqual([])
    const code = scripts.map((s) => s.children).join('')
    expect(code.indexOf("'update'")).toBeGreaterThan(-1)
    expect(code.indexOf("'update'")).toBeLessThan(code.indexOf('gtm.js?id=GTM-KRCNGXKN'))
  })

  test('AnalyticsScripts picks it up with no prop', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    await save({ analytics_storage: true, enabled: true })
    const html = renderToStaticMarkup(await AnalyticsScripts({ payload: main.payload }))
    expect(html).toContain("gtag('consent','update'")
  })

  test('WebmasterHead picks it up from data', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    await save({ analytics_storage: true, enabled: true })
    const data = await getTrackingData(main.payload)
    expect(data.consent).toEqual({ ...denied, analytics_storage: 'granted' })
    expect(renderToStaticMarkup(createElement(WebmasterHead, { data }))).toContain(
      "gtag('consent','update'",
    )
  })

  test('values in data cannot inject code into the script', () => {
    const html = renderToStaticMarkup(
      createElement(WebmasterHead, {
        data: {
          analyticsIds: ['G-ABC123'],
          consent: { analytics_storage: "granted'});alert(1);//" },
          verifications: [],
        } as never,
      }),
    )
    expect(html).not.toContain('alert(1)')
  })

  test('if the settings cannot be read, it fails closed', async () => {
    await create(main.payload, 'analytics', { trackingId: 'G-ABC123' })
    vi.spyOn(main.payload, 'findGlobal').mockRejectedValue(new Error('db down'))
    const log = vi.spyOn(main.payload.logger, 'error').mockImplementation(() => undefined)
    expect((await getTrackingData(main.payload)).consent).toEqual(denied)
    expect(log).toHaveBeenCalled()
  })

  test('the read passes overrideAccess: true', async () => {
    const spy = vi.spyOn(main.payload, 'findGlobal')
    await getTrackingData(main.payload)
    expect(spy).toHaveBeenCalledOnce()
    expect(spy.mock.calls[0][0].overrideAccess).toBe(true)
  })

  test('only an admin session can change it', async () => {
    const { payload } = await boot()
    const update = payload.globals.config.find((g) => String(g.slug) === 'analytics-consent')!
      .access.update
    const as = (user: null | object) => update({ req: { payload, user } } as never)
    expect(await as(null)).toBe(false)
    expect(await as({ collection: 'members' })).toBe(false)
    expect(await as({ _strategy: 'api-key', collection: 'users' })).toBe(false)
    expect(await as({ _strategy: 'local-jwt', collection: 'users' })).toBe(true)
  })

  test('saving it calls onChange, so cached pages can be purged', async () => {
    const onChange = vi.fn()
    const { payload } = await boot({ onChange })
    await save({ enabled: true }, payload)
    expect(onChange).toHaveBeenCalledOnce()
    expect(onChange.mock.calls[0][0]).toMatchObject({
      collection: 'analytics-consent',
      operation: 'update',
    })
  })
})
