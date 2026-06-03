const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const repoRoot = path.resolve(__dirname, '..')

test('detectLang detects ts project by app.ts presence', async () => {
  const { detectLang } = await import('../src/core/detect-platform.ts')
  const lang = await detectLang({
    cwd: path.join(__dirname, 'fixtures/cli-project'),
    miniprogramRoot: 'app',
  })
  assert.equal(lang, 'ts')
})

test('detectLang detects js project by app.js presence', async () => {
  const { detectLang } = await import('../src/core/detect-platform.ts')
  const lang = await detectLang({
    cwd: path.join(__dirname, 'fixtures/js-project'),
    miniprogramRoot: 'miniprogram',
  })
  assert.equal(lang, 'js')
})

test('cli auto-detects js project and generates .js output', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/js-project')
  const generatedFile = path.join(fixtureRoot, 'miniprogram/generated/api.js')
  const originalContent = fs.existsSync(generatedFile)
    ? fs.readFileSync(generatedFile, 'utf8')
    : null

  try {
    const result = spawnSync(
      'node',
      ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', fixtureRoot],
      {
        cwd: repoRoot,
        encoding: 'utf8',
      },
    )

    assert.equal(result.status, 0, result.stderr || result.stdout)
    assert.equal(fs.existsSync(generatedFile), true)

    const content = fs.readFileSync(generatedFile, 'utf8')
    assert.match(content, /module\.exports = config/)
    assert.match(content, /"apiBaseUrl": "https:\/\/dev-api\.example\.com"/)
    // .ts-specific syntax must not appear in .js output
    assert.doesNotMatch(content, /as const/)
    assert.doesNotMatch(content, /export type/)
    assert.doesNotMatch(content, /export default/)
  } finally {
    if (originalContent !== null) {
      fs.writeFileSync(generatedFile, originalContent)
    } else if (fs.existsSync(generatedFile)) {
      fs.unlinkSync(generatedFile)
    }
  }
})

test('cli --lang ts overrides auto-detection for js project', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/js-project')
  const generatedFile = path.join(fixtureRoot, 'miniprogram/generated/api.ts')

  try {
    const result = spawnSync(
      'node',
      ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', fixtureRoot, '--lang', 'ts'],
      {
        cwd: repoRoot,
        encoding: 'utf8',
      },
    )

    assert.equal(result.status, 0, result.stderr || result.stdout)
    assert.equal(fs.existsSync(generatedFile), true)

    const content = fs.readFileSync(generatedFile, 'utf8')
    assert.match(content, /as const/)
    assert.match(content, /export type AppConfig/)
    assert.match(content, /export default config/)
  } finally {
    const tsFile = path.join(fixtureRoot, 'miniprogram/generated/api.ts')
    if (fs.existsSync(tsFile)) {
      fs.unlinkSync(tsFile)
    }
  }
})
