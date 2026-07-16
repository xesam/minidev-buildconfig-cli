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

test('cli dedupes the same field across repeated --pkg flags', { concurrency: false }, () => {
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

test('cli accumulates fields across separate --pkg flags instead of the last one winning', { concurrency: false }, () => {
  // 'foo' is not a known field: if the fields from each --pkg occurrence were
  // accumulated rather than the last flag overwriting the previous one, 'foo'
  // must still surface in validation even though 'version' was passed after it.
  const result = spawnSync(
    'node',
    [
      '--experimental-strip-types',
      'src/cli.ts',
      'generate',
      '--env',
      'dev',
      '--pkg',
      'foo',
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

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Unknown --pkg field: foo/)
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

test('cli does not inject build field by default', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const buildConfig = readConfigFromFile(buildconfigFile)
  assert.equal(Object.hasOwn(buildConfig, 'build'), false)
})

test('cli injects build field when --build flag is passed', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--build', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const buildConfig = readConfigFromFile(buildconfigFile)
  assert.ok(Object.hasOwn(buildConfig, 'build'), 'build field should be present')
  assert.match(buildConfig.build, /^\d{8}\.\d+$/, 'build field should match YYYYMMDD.N format')
  assert.ok(buildConfig.build.endsWith('.1'), 'first build of the day should end with .1')
})

test('cli increments build count on consecutive --build calls', { concurrency: false }, () => {
  spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--build', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--build', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const buildConfig = readConfigFromFile(buildconfigFile)
  assert.ok(buildConfig.build.endsWith('.2'), 'second build should end with .2')
})

test('cli resets build count when date in existing buildconfig differs', { concurrency: false }, () => {
  // pre-write a buildconfig with a past date
  const pastBuildContent = `const config = ${JSON.stringify({ env: 'dev', build: '20000101.9' }, null, 2)} as const\n\nexport type AppConfig = typeof config\n\nexport default config\n`
  fs.writeFileSync(buildconfigFile, pastBuildContent)

  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--build', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const buildConfig = readConfigFromFile(buildconfigFile)
  assert.ok(buildConfig.build.endsWith('.1'), 'build count should reset to 1 when date changes')
  assert.ok(!buildConfig.build.startsWith('20000101'), 'date should be updated to today')
})

test('cli injects both version and build when both flags are passed', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--pkg', 'version', '--build', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const buildConfig = readConfigFromFile(buildconfigFile)
  assert.equal(buildConfig.version, '1.2.3')
  assert.match(buildConfig.build, /^\d{8}\.\d+$/)
})

test('cli injects build field when minidevBuildConfig.build is true in package.json', { concurrency: false }, () => {
  const buildPkgFixtureRoot = path.join(__dirname, 'fixtures/build-pkg-project')
  const buildPkgBuildconfigFile = path.join(buildPkgFixtureRoot, 'app/generated/buildconfig.ts')

  // clean up before and after
  if (fs.existsSync(buildPkgBuildconfigFile)) fs.unlinkSync(buildPkgBuildconfigFile)

  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', buildPkgFixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const buildConfig = readConfigFromFile(buildPkgBuildconfigFile)
  assert.ok(Object.hasOwn(buildConfig, 'build'), 'build field should be present from package.json config')
  assert.match(buildConfig.build, /^\d{8}\.\d+$/)

  // cleanup
  if (fs.existsSync(buildPkgBuildconfigFile)) fs.unlinkSync(buildPkgBuildconfigFile)
})
