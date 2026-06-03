const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

test('resolves generated config path under detected miniprogram root', async () => {
  const { resolveOutput } = await import('../src/core/resolve-output.ts')
  const fixtureRoot = path.join(__dirname, 'fixtures/cli-project')
  const result = await resolveOutput({
    cwd: fixtureRoot,
    miniprogramRoot: './app/',
  })

  assert.equal(result.outputFile, 'app/generated/config.ts')
  assert.equal(path.resolve(fixtureRoot, result.outputFile), path.join(fixtureRoot, 'app/generated/config.ts'))
})

test('resolves named output path for multi-file config', async () => {
  const { resolveNamedOutput } = await import('../src/core/resolve-output.ts')
  const fixtureRoot = path.join(__dirname, 'fixtures/cli-project')
  const result = await resolveNamedOutput({
    cwd: fixtureRoot,
    miniprogramRoot: './app/',
    configName: 'api',
  })

  assert.equal(result.outputFile, 'app/generated/api.ts')
  assert.equal(path.resolve(fixtureRoot, result.outputFile), path.join(fixtureRoot, 'app/generated/api.ts'))
})
