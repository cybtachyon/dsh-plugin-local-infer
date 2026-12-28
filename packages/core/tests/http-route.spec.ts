import { describe, expect, it } from 'vitest'
import {
  MAX_BODY_BYTES,
  RouteError,
  RouteResponder,
  defineRoute,
} from '../src/http-route.ts'

function fakeRes() {
  const res = {
    status: 0,
    body: '',
    chunks: [] as string[],
    ends: 0,
    writeHead(status: number) {
      if (res.status !== 0) {
        throw new Error('headers already sent')
      }
      res.status = status
      return res
    },
    write(chunk: string) {
      res.chunks.push(chunk)
      return res
    },
    end(body?: string) {
      res.ends += 1
      if (body !== undefined) {
        res.body = body
      }
      return res
    },
  }
  return res
}

function fakeReq(method: string, url: string, body?: string) {
  const chunks = body === undefined ? [] : [Buffer.from(body)]
  return {
    method,
    url,
    destroyed: false,
    destroy() {
      this.destroyed = true
    },
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) {
        yield chunk
      }
    },
  }
}

describe('core http-route template', () => {
  it('carries the spec auth posture and answers a GET through the responder', async () => {
    const route = defineRoute({
      name: 'probe-get',
      path: '/probe',
      method: 'GET',
      auth: 'required',
      failStatus: 500,
      run: async (input, res) => {
        res.json(200, { q: input.url.searchParams.get('q') })
      },
    })
    expect(route).toMatchObject({ name: 'probe-get', kind: 'exact', path: '/probe', auth: 'required' })
    const res = fakeRes()
    await route.handler(fakeReq('GET', '/probe?q=one'), res)
    expect(res.status).toBe(200)
    expect(JSON.parse(res.body)).toEqual({ q: 'one' })
  })

  it('guards the method with 405', async () => {
    const route = defineRoute({
      name: 'probe-get',
      path: '/probe',
      method: 'GET',
      auth: 'required',
      failStatus: 500,
      run: async (_input, res) => res.json(200, {}),
    })
    const res = fakeRes()
    await route.handler(fakeReq('POST', '/probe', '{}'), res)
    expect(res.status).toBe(405)
  })

  it('reads a bounded POST body and rejects an oversize body with 413', async () => {
    const route = defineRoute({
      name: 'probe-post',
      path: '/probe/save',
      method: 'POST',
      auth: 'required',
      failStatus: 400,
      tooLargeMessage: 'probe payload too large',
      run: async ({ body }, res) => {
        res.json(200, { echoed: body })
      },
    })
    const ok = fakeRes()
    await route.handler(fakeReq('POST', '/probe/save', '{"a":1}'), ok)
    expect(ok.status).toBe(200)
    expect(JSON.parse(ok.body)).toEqual({ echoed: { a: 1 } })

    const big = fakeRes()
    const oversize = fakeReq('POST', '/probe/save', 'x'.repeat(MAX_BODY_BYTES + 1))
    await route.handler(oversize, big)
    expect(big.status).toBe(413)
    expect(JSON.parse(big.body)).toEqual({ error: 'probe payload too large' })
    expect(oversize.destroyed).toBe(true)
  })

  it('maps a RouteError to its own status and other failures to failStatus', async () => {
    const guarded = defineRoute({
      name: 'probe-guarded',
      path: '/probe/guarded',
      method: 'GET',
      auth: 'required',
      failStatus: 500,
      run: async () => {
        throw new RouteError(400, 'bad input')
      },
    })
    const res = fakeRes()
    await guarded.handler(fakeReq('GET', '/probe/guarded'), res)
    expect(res.status).toBe(400)
    expect(JSON.parse(res.body)).toEqual({ error: 'bad input' })

    const broken = defineRoute({
      name: 'probe-broken',
      path: '/probe/broken',
      method: 'GET',
      auth: 'required',
      failStatus: 502,
      run: async () => {
        throw new Error('boom')
      },
    })
    const failed = fakeRes()
    await broken.handler(fakeReq('GET', '/probe/broken'), failed)
    expect(failed.status).toBe(502)
    expect(JSON.parse(failed.body)).toEqual({ error: 'boom' })
  })

  it('opens streams and streams chunks through the responder', () => {
    const res = fakeRes()
    const responder = new RouteResponder(res)
    responder.ndjsonStream()
    expect(res.status).toBe(200)
    responder.write('{"event":"start"}\n')
    responder.end()
    expect(res.chunks).toEqual(['{"event":"start"}\n'])
  })

  it('ends an already-streamed response instead of writing a second head on failure', async () => {
    const route = defineRoute({
      name: 'probe-stream-fails',
      path: '/probe/stream',
      method: 'GET',
      auth: 'required',
      failStatus: 500,
      run: async (_input, res) => {
        res.ndjsonStream()
        throw new Error('boom after stream open')
      },
    })
    const res = fakeRes()
    await expect(route.handler(fakeReq('GET', '/probe/stream'), res)).resolves.toBeUndefined()
    expect(res.status).toBe(200)
    expect(res.ends).toBe(1)
  })
})
