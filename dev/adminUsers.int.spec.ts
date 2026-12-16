/**
 * La collection `users` qui non dichiara alcun `access`: è il caso di un'app lasciata ai default.
 * Eseguibile sia su Payload 3 sia su Payload 4.
 */
import type { CollectionSlug, Payload, SanitizedConfig } from 'payload'

import { sqliteAdapter } from '@payloadcms/db-sqlite'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { buildConfig, getPayload, handleEndpoints } from 'payload'
import { afterEach, describe, expect, test } from 'vitest'

import { payloadPluginWebmasterTools } from '../src/index.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'webmaster-tools-users-'))
const password = 'test-password'
const stolen = 'stolen-password'
const keys = {
  bots: '7d1e2a90-0c4b-4f6e-8a11-9b2c3d4e5f60',
  users: '3b2f0c4e-6a51-4d8b-9a57-1f2e3d4c5b6a',
}

let counter = 0
let payload: Payload
let config: SanitizedConfig
let cacheKey: string

const create = (collection: string, data: object) =>
  payload.create({
    collection: collection as CollectionSlug,
    data: data as never,
    overrideAccess: true,
  }) as unknown as Promise<{ id: number }>

const boot = async (options: Parameters<typeof payloadPluginWebmasterTools>[0] = {}) => {
  cacheKey = `users-${++counter}`
  config = await buildConfig({
    admin: { user: 'users' },
    collections: [
      { slug: 'users', auth: { useAPIKey: true }, fields: [] },
      { slug: 'bots', auth: { useAPIKey: true }, fields: [] },
      { slug: 'members', auth: true, fields: [] },
    ],
    db: sqliteAdapter({ client: { url: `file:${path.join(dir, `${cacheKey}.db`)}` }, push: true }),
    plugins: [payloadPluginWebmasterTools(options)],
    secret: 'test-secret',
    telemetry: false,
  })
  payload = await getPayload({ config, key: cacheKey })

  await create('users', {
    apiKey: keys.users,
    email: 'admin@example.com',
    enableAPIKey: true,
    password,
  })
  await create('bots', { apiKey: keys.bots, email: 'bot@example.com', enableAPIKey: true, password })
  await create('members', { email: 'member@example.com', password })
}

const request = (method: string, route: string, authorization?: string, body?: unknown) =>
  handleEndpoints({
    config,
    payloadInstanceCacheKey: cacheKey,
    request: new Request(`http://localhost:3000/api${route}`, {
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        'Content-Type': 'application/json',
        ...(authorization ? { Authorization: authorization } : {}),
      },
      method,
    }),
  } as never)

const login = async (collection: string, email: string, pass = password) => {
  const response = await request('POST', `/${collection}/login`, undefined, {
    email,
    password: pass,
  })
  const { token } = (await response.json()) as { token?: string }
  return token ? `JWT ${token}` : null
}

const callers: [string, () => Promise<string>][] = [
  ['the API key of an admin', () => Promise.resolve(`users API-Key ${keys.users}`)],
  ['an API key of another collection', () => Promise.resolve(`bots API-Key ${keys.bots}`)],
  ['a member session', async () => (await login('members', 'member@example.com'))!],
]

afterEach(async () => {
  await payload?.destroy()
})

describe.each(callers)('%s', (_, getAuth) => {
  test('cannot take over an admin by changing their password', async () => {
    await boot()
    await request('PATCH', '/users/1', await getAuth(), { password: stolen })
    expect(await login('users', 'admin@example.com', stolen)).toBeNull()
    expect(await login('users', 'admin@example.com')).not.toBeNull()
  })

  test('cannot do it with a bulk update', async () => {
    await boot()
    await request('PATCH', '/users?where[id][equals]=1', await getAuth(), { password: stolen })
    expect(await login('users', 'admin@example.com', stolen)).toBeNull()
  })

  test('cannot change the email of an admin', async () => {
    await boot()
    const response = await request('PATCH', '/users/1', await getAuth(), {
      email: 'evil@example.com',
    })
    expect(response.status).toBe(403)
  })

  test('cannot create a new admin', async () => {
    await boot()
    await request('POST', '/users', await getAuth(), { email: 'evil@example.com', password })
    expect(await login('users', 'evil@example.com')).toBeNull()
  })

  test('cannot delete an admin', async () => {
    await boot()
    await create('users', { email: 'second@example.com', password })
    await request('DELETE', '/users/2', await getAuth())
    expect(await login('users', 'second@example.com')).not.toBeNull()
  })
})

describe('what keeps working', () => {
  test('an admin session can create, update and delete admins', async () => {
    await boot()
    const auth = (await login('users', 'admin@example.com'))!
    expect(
      (await request('POST', '/users', auth, { email: 'second@example.com', password })).status,
    ).toBe(201)
    expect((await request('PATCH', '/users/2', auth, { password: 'another-password' })).status).toBe(
      200,
    )
    expect(await login('users', 'second@example.com', 'another-password')).not.toBeNull()
    expect((await request('DELETE', '/users/2', auth)).status).toBe(200)
  })

  test('an API key can still read', async () => {
    await boot()
    const response = await request('GET', '/users/me', `users API-Key ${keys.users}`)
    expect(await response.json()).toMatchObject({ user: { email: 'admin@example.com' } })
  })

  test('trusted server code (overrideAccess: true) is not blocked', async () => {
    await boot()
    await payload.update({
      id: 1,
      collection: 'users' as CollectionSlug,
      data: { password: 'rotated-password' } as never,
      overrideAccess: true,
      req: { user: { id: 1, _strategy: 'api-key', collection: 'users' } } as never,
    })
    expect(await login('users', 'admin@example.com', 'rotated-password')).not.toBeNull()
  })

  test.each([{ protectAdminUsers: false }, { disabled: true }])(
    'with %j the plugin leaves the users collection alone',
    async (options) => {
      await boot(options as never)
      const hooks = payload.collections['users' as CollectionSlug].config.hooks.beforeOperation
      expect((hooks ?? []).map((hook) => hook.name)).not.toContain('protectAdminUsers')
    },
  )
})
