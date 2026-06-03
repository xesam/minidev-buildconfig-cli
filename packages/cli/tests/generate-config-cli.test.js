const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const repoRoot = path.resolve(__dirname, '..')
const fixtureRoot = path.join(__dirname, 'fixtures/cli-project')
const generatedFile = path.join(fixtureRoot, 'app/generated/app.ts')
const originalGeneratedContent = fs.existsSync(generatedFile)
  ? fs.readFileSync(generatedFile, 'utf8')
  : null

function cleanupGeneratedFile() {
  if (originalGeneratedContent === null && fs.existsSync(generatedFile)) {
    fs.unlinkSync(generatedFile)
  }
}

test.beforeEach(() => {
  cleanupGeneratedFile()
})

test.after(() => {
  if (originalGeneratedContent === null) {
    cleanupGeneratedFile()
    return
  }

  fs.writeFileSync(generatedFile, originalGeneratedContent)
})

test('cli generates config.ts for detected wechat project', () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', fixtureRoot],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.match(result.stdout, /app:/)
  assert.equal(fs.existsSync(generatedFile), true)

  const content = fs.readFileSync(generatedFile, 'utf8')
  assert.match(content, /"env": "dev"/)
  assert.match(content, /cli-dev-fixture/)
  assert.match(content, /https:\/\/dev-api\.example\.com/)
})
