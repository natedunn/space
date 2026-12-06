import { describe, expect, it } from 'vitest'
import { verifyRouting } from '../workers/gateway/src/routing'
import { routingPrefix } from './authGateway'

describe('routingPrefix', () => {
  it('produces a prefix the gateway accepts', async () => {
    const target = 'https://clever-avocet-368.convex.site'
    const prefix = await routingPrefix('secret', 'github', target)

    expect(await verifyRouting('secret', 'github', `${prefix}state`)).toEqual({
      target,
      state: 'state',
    })
    expect(await verifyRouting('other', 'github', `${prefix}state`)).toBeNull()
  })
})
