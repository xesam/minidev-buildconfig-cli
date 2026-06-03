const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

test('loads minidevBuildConfig from package.json', async () => {
  const { loadUserConfig } = await import('../src/core/load-user-config.ts')
  const cwd = path.join(process.cwd(), 'tests/fixtures/package-config-project')
  const result = await loadUserConfig(cwd)

  assert.equal(result.configDir, 'build-configs')
  assert.equal(result.platform, 'wechat')
})
