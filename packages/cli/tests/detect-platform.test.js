const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

test('detects wechat project and its miniprogramRoot', async () => {
  const { detectPlatforms } = await import('../src/core/detect-platform.ts')
  const result = await detectPlatforms(path.join(process.cwd(), 'tests/fixtures/wechat-project'))

  assert.equal(result.length, 1)
  assert.equal(result[0].platform, 'wechat')
  assert.equal(result[0].miniprogramRoot, 'miniprogram')
})

test('detects alipay project and its miniprogramRoot', async () => {
  const { detectPlatforms } = await import('../src/core/detect-platform.ts')
  const result = await detectPlatforms(path.join(process.cwd(), 'tests/fixtures/alipay-project'))

  assert.equal(result.length, 1)
  assert.equal(result[0].platform, 'alipay')
  assert.equal(result[0].miniprogramRoot, 'src')
})

test('returns multiple candidates when multiple platforms are present', async () => {
  const { detectPlatforms } = await import('../src/core/detect-platform.ts')
  const result = await detectPlatforms(path.join(process.cwd(), 'tests/fixtures/multi-platform-project'))

  assert.deepEqual(result, [
    {
      platform: 'wechat',
      miniprogramRoot: 'miniprogram',
    },
    {
      platform: 'tt',
      miniprogramRoot: 'src',
    },
  ])
})
