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

function resetGeneratedFile() {
  if (originalGeneratedContent === null) {
    if (fs.existsSync(generatedFile)) {
      fs.unlinkSync(generatedFile)
    }
    return
  }

  fs.writeFileSync(generatedFile, originalGeneratedContent)
}

function readGeneratedConfig() {
  const content = fs.readFileSync(generatedFile, 'utf8')
  const startMarker = 'const config = '
  const start = content.indexOf(startMarker)
  assert.ok(start >= 0, 'generated file should contain a config declaration')

  const payloadStart = content.indexOf('{', start + startMarker.length)
  assert.ok(payloadStart >= 0, 'generated file should contain a config object')

  let depth = 0
  let inString = false
  let escaped = false

  for (let index = payloadStart; index < content.length; index += 1) {
    const char = content[index]

    if (inString) {
      if (escaped) {
        escaped = false
      } else if (char === '\\') {
        escaped = true
      } else if (char === '"') {
        inString = false
      }
      continue
    }

    if (char === '"') {
      inString = true
      continue
    }

    if (char === '{') {
      depth += 1
      continue
    }

    if (char === '}') {
      depth -= 1
      if (depth === 0) {
        return JSON.parse(content.slice(payloadStart, index + 1))
      }
    }
  }

  assert.fail('generated file should contain a complete config object')
}

test.beforeEach(() => {
  resetGeneratedFile()
})

test.after(() => {
  resetGeneratedFile()
})

test('cli generates config.ts for detected wechat project', { concurrency: false }, () => {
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

  const config = readGeneratedConfig()
  assert.equal(config.env, 'dev')
  assert.equal(config.fixtureToken, 'cli-dev-fixture')
  assert.equal(config.apiBaseUrl, 'https://dev-api.example.com')
})

test('cli does not inject version by default', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', fixtureRoot],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const config = readGeneratedConfig()
  assert.equal(Object.hasOwn(config, 'version'), false)
})

test('cli injects version when use-package-version is enabled', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    [
      '--experimental-strip-types',
      'src/cli.ts',
      'generate',
      '--env',
      'dev',
      '--use-package-version',
      '--cwd',
      fixtureRoot,
    ],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const config = readGeneratedConfig()
  assert.equal(config.version, '1.2.3')
})
