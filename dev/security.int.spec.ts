import { sqliteAdapter } from '@payloadcms/db-sqlite'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { buildConfig, getPayload, handleEndpoints, type Payload, type SanitizedConfig } from 'payload'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'

import { WebmasterHead } from '../src/exports/react.js'
import { payloadPluginWebmasterTools } from '../src/index.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'webmaster-tools-test-'))
const onChange = vi.fn()
const password = 'test-password'
const apiKey = '3b2f0c4e-6a51-4d8b-9a57-1f2e3d4c5b6a'

let payload: Payload
let config: SanitizedConfig
let adminJWT: string
let customerJWT: string

const request = (method: string, route: string, authorization?: string, body?: unknown) =>
  handleEndpoints({
    config,
    request: new Request(`http://localhost:3000/api${route}`, {
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        'Content-Type': 'application/json',
        ...(authorization ? { Authorization: authorization } : {}),
      },
      method,
    }),
  })

beforeAll(async () => {
  config = await buildConfig({
    admin: { user: 'users' },
    collections: [
      // useSessions: false è il caso in cui /refresh-token emetterebbe un JWT a una API key
      { slug: 'users', auth: { useAPIKey: true, useSessions: false }, fields: [] },
      { slug: 'customers', auth: true, fields: [] },
    ],
    db: sqliteAdapter({ client: { url: `file:${path.join(dir, 'test.db')}` } }),
    plugins: [payloadPluginWebmasterTools({ onChange })],
    secret: 'test-secret',
    telemetry: false,
  })
  payload = await getPayload({ config, key: 'security' })

  await payload.create({ collection: 'users' as never,
    data: { apiKey, email: 'admin@example.com', enableAPIKey: true, password } as never,
    overrideAccess: true,
  })
  await payload.create({ collection: 'customers' as never,
    data: { email: 'customer@example.com', password } as never,
    overrideAccess: true,
  })

  const login = async (collection: string, email: string) => {
    const { token } = await payload.login({
      collection: collection as never,
      data: { email, password } as never,
    })
    return `JWT ${token}`
  }
  adminJWT = await login('users', 'admin@example.com')
  customerJWT = await login('customers', 'customer@example.com')
})

afterAll(async () => {
  await payload?.destroy()
  try {
    fs.rmSync(dir, { force: true, recursive: true })
  } catch {
    // Windows può tenere aperto il file SQLite ancora per un attimo
  }
})

beforeEach(() => {
  onChange.mockReset()
})

describe.each([
  ['webmaster-tools', { verificationCode: 'original' }, { verificationCode: 'changed' }],
  ['analytics', { trackingId: 'G-ORIGINAL' }, { trackingId: 'G-CHANGED' }],
])('%s access', (slug, data, changed) => {
  let id: number

  beforeAll(async () => {
    const doc = await payload.create({ collection: slug as never, data: data as never, overrideAccess: true })
    id = doc.id as number
  })

  const callers = [
    ['anonymous', () => undefined],
    ['API key', () => `users API-Key ${apiKey}`],
    ['other auth collection', () => customerJWT],
  ] as const

  describe.each(callers)('%s', (_, auth) => {
    test('cannot create', async () => {
      expect((await request('POST', `/${slug}`, auth(), data)).status).toBe(403)
    })
    test('cannot update', async () => {
      expect((await request('PATCH', `/${slug}/${id}`, auth(), changed)).status).toBe(403)
    })
    test('cannot delete', async () => {
      expect((await request('DELETE', `/${slug}/${id}`, auth())).status).toBe(403)
    })
  })

  test('admin session can create, update and delete', async () => {
    const created = await request('POST', `/${slug}`, adminJWT, data)
    expect(created.status).toBe(201)
    const { doc } = (await created.json()) as { doc: { id: number } }
    expect((await request('PATCH', `/${slug}/${doc.id}`, adminJWT, changed)).status).toBe(200)
    expect((await request('DELETE', `/${slug}/${doc.id}`, adminJWT)).status).toBe(200)
  })
})

describe('API key escalation', () => {
  const auth = `users API-Key ${apiKey}`

  test('the key itself is valid, so the 403s above come from access control', async () => {
    const res = await request('GET', '/users/me', auth)
    expect(await res.json()).toMatchObject({ user: { _strategy: 'api-key' } })
  })

  test('cannot be exchanged for a session token', async () => {
    const res = await request('POST', '/users/refresh-token', auth, {})
    expect(res.status).toBe(403)
    expect(await res.json()).not.toHaveProperty('refreshedToken')
  })

  test('a normal session can still refresh', async () => {
    expect((await request('POST', '/users/refresh-token', adminJWT, {})).status).toBe(200)
  })
})

describe('onChange', () => {
  test('runs after create, update and delete', async () => {
    const collection = 'webmaster-tools' as never
    const { id } = await payload.create({ collection, data: { verificationCode: 'a' } as never, overrideAccess: true })
    await payload.update({ id, collection, data: { verificationCode: 'b' } as never, overrideAccess: true })
    await payload.delete({ id, collection, overrideAccess: true })
    expect(onChange.mock.calls.map(([args]) => [args.collection, args.operation])).toEqual([
      ['webmaster-tools', 'create'],
      ['webmaster-tools', 'update'],
      ['webmaster-tools', 'delete'],
    ])
  })

  test('a failing callback does not fail the save', async () => {
    onChange.mockRejectedValue(new Error('purge failed'))
    const doc = await payload.create({ collection: 'analytics' as never,
      data: { trackingId: 'G-SAFE' } as never,
      overrideAccess: true,
    })
    expect(onChange).toHaveBeenCalledOnce()
    await payload.delete({ id: doc.id, collection: 'analytics' as never, overrideAccess: true })
  })
})

describe('WebmasterHead', () => {
  test('renders one meta per code, escaped, and only valid IDs', () => {
    const html = renderToStaticMarkup(
      createElement(WebmasterHead, {
        data: {
          analyticsIds: ['G-ABC123', "G-X');alert(1)//"],
          verifications: [
            { code: 'one', service: 'google' },
            { code: '"><script>x</script>', service: 'google' },
          ],
        },
      }),
    )
    expect(html.match(/name="google-site-verification"/g)).toHaveLength(2)
    expect(html).not.toContain('<script>x')
    expect(html).toContain("gtag('config','G-ABC123');")
    expect(html).not.toContain('alert(1)')
  })

  test('renders nothing without entries', () => {
    expect(
      renderToStaticMarkup(
        createElement(WebmasterHead, { data: { analyticsIds: [], verifications: [] } }),
      ),
    ).toBe('')
  })
})
