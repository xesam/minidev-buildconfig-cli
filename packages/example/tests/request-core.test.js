const test = require('node:test')
const assert = require('node:assert/strict')

test('buildUrl normalizes duplicated slashes', async () => {
  const { buildUrl } = await import('../miniprogram/services/request-core.ts')

  assert.equal(
    buildUrl('https://api.example.com/', '/health'),
    'https://api.example.com/health'
  )
  assert.equal(
    buildUrl('https://api.example.com', 'health'),
    'https://api.example.com/health'
  )
})

test('buildRequestOptions uses default GET method', async () => {
  const { buildRequestOptions } = await import('../miniprogram/services/request-core.ts')

  const result = buildRequestOptions('https://api.example.com', {
    path: '/health',
  })

  assert.equal(result.url, 'https://api.example.com/health')
  assert.equal(result.method, 'GET')
})

test('createRequester resolves response payload', async () => {
  const { createRequester } = await import('../miniprogram/services/request-core.ts')

  const request = createRequester('https://api.example.com', (options) => {
    options.success?.({
      data: { ok: true },
      statusCode: 200,
      header: {},
      cookies: [],
      errMsg: 'request:ok',
    })
    return {} 
  })

  const result = await request({
    path: '/health',
    method: 'GET',
  })

  assert.deepEqual(result.data, { ok: true })
  assert.equal(result.statusCode, 200)
})

test('createRequester rejects when underlying request fails', async () => {
  const { createRequester } = await import('../miniprogram/services/request-core.ts')

  const request = createRequester('https://api.example.com', (options) => {
    options.fail?.({
      errMsg: 'request:fail',
    })
    return {}
  })

  await assert.rejects(
    request({ path: '/health' }),
    /request:fail/
  )
})
