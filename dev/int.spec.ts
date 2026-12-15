import type { Payload } from 'payload'

import config from '@payload-config'
import { getPayload } from 'payload'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

let payload: Payload

afterAll(async () => {
  await payload.destroy()
})

beforeAll(async () => {
  payload = await getPayload({ config })
})

describe('Plugin integration tests', () => {
  test('plugin creates webmaster-tools and analytics collections', () => {
    expect(payload.collections['webmaster-tools']).toBeDefined()
    expect(payload.collections['analytics']).toBeDefined()
  })
})
