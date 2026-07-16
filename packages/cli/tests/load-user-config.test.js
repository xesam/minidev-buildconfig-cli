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

test('loads miniprogramPackagePath from minidevBuildConfig', async () => {
  const { loadUserConfig } = await import('../src/core/load-user-config.ts')
  const cwd = path.join(process.cwd(), 'tests/fixtures/miniprogram-package-project')
  const result = await loadUserConfig(cwd)

  assert.equal(result.miniprogramPackagePath, undefined) // 未设置时为 undefined
})

test('loadMiniprogramPackageVersion reads version from miniprogram package.json', async () => {
  const { loadMiniprogramPackageVersion } = await import('../src/core/load-user-config.ts')
  const miniPkgPath = path.join(process.cwd(), 'tests/fixtures/miniprogram-package-project/miniprogram/package.json')
  const version = await loadMiniprogramPackageVersion(miniPkgPath)

  assert.equal(version, '2.3.4')
})

test('loadMiniprogramPackageVersion returns undefined for non-existent file', async () => {
  const { loadMiniprogramPackageVersion } = await import('../src/core/load-user-config.ts')
  const version = await loadMiniprogramPackageVersion('/non/existent/path/package.json')

  assert.equal(version, undefined)
})

test('loads outputs array from minidevBuildConfig', async () => {
  const { loadUserConfig } = await import('../src/core/load-user-config.ts')
  const cwd = path.join(process.cwd(), 'tests/fixtures/package-config-project')
  const result = await loadUserConfig(cwd)

  assert.deepEqual(result.outputs, ['src/generated', 'src/sub/generated'])
})

test('outputs is undefined when not set in minidevBuildConfig', async () => {
  const { loadUserConfig } = await import('../src/core/load-user-config.ts')
  // cli-project has no outputs field
  const cwd = path.join(process.cwd(), 'tests/fixtures/cli-project')
  const result = await loadUserConfig(cwd)

  assert.equal(result.outputs, undefined)
})

test('loads format from minidevBuildConfig', async () => {
  const { loadUserConfig } = await import('../src/core/load-user-config.ts')
  const cwd = path.join(process.cwd(), 'tests/fixtures/format-config-project')
  const result = await loadUserConfig(cwd)

  assert.equal(result.format, 'esm')
})

test('format is undefined when not set in minidevBuildConfig', async () => {
  const { loadUserConfig } = await import('../src/core/load-user-config.ts')
  // cli-project has no format field
  const cwd = path.join(process.cwd(), 'tests/fixtures/cli-project')
  const result = await loadUserConfig(cwd)

  assert.equal(result.format, undefined)
})

test('loadPackageModuleType reads the "type" field from package.json', async () => {
  const { loadPackageModuleType } = await import('../src/core/load-user-config.ts')
  const pkgPath = path.join(process.cwd(), 'tests/fixtures/esm-type-project/package.json')
  const type = await loadPackageModuleType(pkgPath)

  assert.equal(type, 'module')
})

test('loadPackageModuleType returns undefined when "type" field is absent', async () => {
  const { loadPackageModuleType } = await import('../src/core/load-user-config.ts')
  const pkgPath = path.join(process.cwd(), 'tests/fixtures/cli-project/package.json')
  const type = await loadPackageModuleType(pkgPath)

  assert.equal(type, undefined)
})

test('loadPackageModuleType returns undefined for non-existent file', async () => {
  const { loadPackageModuleType } = await import('../src/core/load-user-config.ts')
  const type = await loadPackageModuleType('/non/existent/path/package.json')

  assert.equal(type, undefined)
})
