const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const repoRoot = path.resolve(__dirname, '..')
const fixtureRoot = path.join(__dirname, 'fixtures/cli-project')
const generatedFile = path.join(fixtureRoot, 'app/generated/app.ts')
const buildconfigFile = path.join(fixtureRoot, 'app/generated/buildconfig.ts')
const originalGeneratedContent = fs.existsSync(generatedFile)
  ? fs.readFileSync(generatedFile, 'utf8')
  : null
const originalBuildConfigContent = fs.existsSync(buildconfigFile)
  ? fs.readFileSync(buildconfigFile, 'utf8')
  : null

function resetGeneratedFiles() {
  if (originalGeneratedContent === null) {
    if (fs.existsSync(generatedFile)) fs.unlinkSync(generatedFile)
  } else {
    fs.writeFileSync(generatedFile, originalGeneratedContent)
  }

  if (originalBuildConfigContent === null) {
    if (fs.existsSync(buildconfigFile)) fs.unlinkSync(buildconfigFile)
  } else {
    fs.writeFileSync(buildconfigFile, originalBuildConfigContent)
  }
}

function readConfigFromFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8')
  const startMarker = 'const config = '
  const start = content.indexOf(startMarker)
  assert.ok(start >= 0, `${filePath} should contain a config declaration`)

  const payloadStart = content.indexOf('{', start + startMarker.length)
  assert.ok(payloadStart >= 0, `${filePath} should contain a config object`)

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

  assert.fail(`${filePath} should contain a complete config object`)
}

test.beforeEach(() => {
  resetGeneratedFiles()
})

test.after(() => {
  resetGeneratedFiles()
})

test('cli generates configs for detected wechat project', { concurrency: false }, () => {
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
  assert.equal(fs.existsSync(buildconfigFile), true)

  const buildConfig = readConfigFromFile(buildconfigFile)
  assert.equal(buildConfig.env, 'dev')
  assert.equal(Object.hasOwn(buildConfig, 'version'), false)

  const appConfig = readConfigFromFile(generatedFile)
  assert.equal(Object.hasOwn(appConfig, 'env'), false)
  assert.equal(appConfig.fixtureToken, 'cli-dev-fixture')
  assert.equal(appConfig.apiBaseUrl, 'https://dev-api.example.com')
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

  const buildConfig = readConfigFromFile(buildconfigFile)
  assert.equal(buildConfig.env, 'dev')
  assert.equal(Object.hasOwn(buildConfig, 'version'), false)
})

test('cli injects version when --pkg version is passed', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    [
      '--experimental-strip-types',
      'src/cli.ts',
      'generate',
      '--env',
      'dev',
      '--pkg',
      'version',
      '--cwd',
      fixtureRoot,
    ],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const buildConfig = readConfigFromFile(buildconfigFile)
  assert.equal(buildConfig.env, 'dev')
  assert.equal(buildConfig.version, '1.2.3')
})

test('cli reads version from miniprogramRoot/package.json when root has no version', { concurrency: false }, () => {
  const miniFixtureRoot = path.join(__dirname, 'fixtures/miniprogram-package-project')
  const miniBuildconfigFile = path.join(miniFixtureRoot, 'miniprogram/generated/buildconfig.ts')

  const result = spawnSync(
    'node',
    [
      '--experimental-strip-types',
      'src/cli.ts',
      'generate',
      '--env',
      'dev',
      '--pkg',
      'version',
      '--cwd',
      miniFixtureRoot,
    ],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const buildConfig = readConfigFromFile(miniBuildconfigFile)
  assert.equal(buildConfig.env, 'dev')
  assert.equal(buildConfig.version, '2.3.4') // 从 miniprogram/package.json 读取
})
