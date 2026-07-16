const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

test('loads json5 environment config with comments and trailing commas', async () => {
  const { loadAllEnvConfigs } = await import('../src/core/load-env-config.ts')
  const cwd = path.join(process.cwd(), 'tests/fixtures/json5-project')
  const result = await loadAllEnvConfigs({
    cwd,
    env: 'dev',
    configDir: 'configs',
  })

  assert.equal(typeof result.app, 'object')
  assert.equal(result.app.enableMock, true)
})

test('returns an empty object when the config directory does not exist', async () => {
  const { loadAllEnvConfigs } = await import('../src/core/load-env-config.ts')
  const cwd = path.join(process.cwd(), 'tests/fixtures/wechat-project')
  const result = await loadAllEnvConfigs({
    cwd,
    env: 'dev',
    configDir: 'configs',
  })

  assert.deepEqual(result, {})
})
