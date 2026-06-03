const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const repoRoot = path.resolve(__dirname, '..')
const overrideFixtureRoot = path.join(__dirname, 'fixtures/override-project')
const overrideGeneratedFile = path.join(overrideFixtureRoot, 'app-overridden/generated/app.ts')
const originalOverrideGeneratedContent = fs.existsSync(overrideGeneratedFile)
  ? fs.readFileSync(overrideGeneratedFile, 'utf8')
  : null

function cleanupOverrideGeneratedFile() {
  if (originalOverrideGeneratedContent === null && fs.existsSync(overrideGeneratedFile)) {
    fs.unlinkSync(overrideGeneratedFile)
  }
}

test.beforeEach(() => {
  cleanupOverrideGeneratedFile()
})

test.after(() => {
  if (originalOverrideGeneratedContent === null) {
    cleanupOverrideGeneratedFile()
    return
  }

  fs.writeFileSync(overrideGeneratedFile, originalOverrideGeneratedContent)
})

test('cli fails with multiple detected platforms without explicit platform', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/multi-platform-project')
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', fixtureRoot],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /multiple platforms detected/i)
  assert.match(result.stderr, /--platform/)
})

test('cli uses package.json overrides for config directory and miniprogramRoot', () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', overrideFixtureRoot],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.match(result.stdout, /app:/)
  assert.equal(fs.existsSync(overrideGeneratedFile), true)

  const content = fs.readFileSync(overrideGeneratedFile, 'utf8')
  assert.match(content, /override-dev-fixture/)
  assert.match(content, /https:\/\/override-dev\.example\.com/)
})
