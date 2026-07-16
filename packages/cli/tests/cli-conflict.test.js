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
const noVersionFixtureRoot = path.join(__dirname, 'fixtures/no-version-project')
const noVersionGeneratedFile = path.join(noVersionFixtureRoot, 'miniprogram/generated/app.ts')
const originalNoVersionGeneratedContent = fs.existsSync(noVersionGeneratedFile)
  ? fs.readFileSync(noVersionGeneratedFile, 'utf8')
  : null
const missingPackageFixtureRoot = path.join(__dirname, 'fixtures/missing-package-project')
const missingPackageGeneratedFile = path.join(missingPackageFixtureRoot, 'miniprogram/generated/app.ts')
const originalMissingPackageGeneratedContent = fs.existsSync(missingPackageGeneratedFile)
  ? fs.readFileSync(missingPackageGeneratedFile, 'utf8')
  : null
const invalidPackageFixtureRoot = path.join(__dirname, 'fixtures/invalid-package-project')
const invalidPackageGeneratedFile = path.join(invalidPackageFixtureRoot, 'miniprogram/generated/app.ts')
const originalInvalidPackageGeneratedContent = fs.existsSync(invalidPackageGeneratedFile)
  ? fs.readFileSync(invalidPackageGeneratedFile, 'utf8')
  : null

function cleanupOverrideGeneratedFile() {
  if (originalOverrideGeneratedContent === null && fs.existsSync(overrideGeneratedFile)) {
    fs.unlinkSync(overrideGeneratedFile)
  }
}

function cleanupNoVersionGeneratedFile() {
  if (originalNoVersionGeneratedContent === null && fs.existsSync(noVersionGeneratedFile)) {
    fs.unlinkSync(noVersionGeneratedFile)
  }
}

function cleanupMissingPackageGeneratedFile() {
  if (originalMissingPackageGeneratedContent === null && fs.existsSync(missingPackageGeneratedFile)) {
    fs.unlinkSync(missingPackageGeneratedFile)
  }
}

function cleanupInvalidPackageGeneratedFile() {
  if (originalInvalidPackageGeneratedContent === null && fs.existsSync(invalidPackageGeneratedFile)) {
    fs.unlinkSync(invalidPackageGeneratedFile)
  }
}

test.beforeEach(() => {
  cleanupOverrideGeneratedFile()
  cleanupNoVersionGeneratedFile()
  cleanupMissingPackageGeneratedFile()
  cleanupInvalidPackageGeneratedFile()
})

test.after(() => {
  if (originalOverrideGeneratedContent === null) {
    cleanupOverrideGeneratedFile()
  } else {
    fs.writeFileSync(overrideGeneratedFile, originalOverrideGeneratedContent)
  }

  if (originalNoVersionGeneratedContent === null) {
    cleanupNoVersionGeneratedFile()
  } else {
    fs.writeFileSync(noVersionGeneratedFile, originalNoVersionGeneratedContent)
  }

  if (originalMissingPackageGeneratedContent === null) {
    cleanupMissingPackageGeneratedFile()
  } else {
    fs.writeFileSync(missingPackageGeneratedFile, originalMissingPackageGeneratedContent)
  }

  if (originalInvalidPackageGeneratedContent === null) {
    cleanupInvalidPackageGeneratedFile()
  } else {
    fs.writeFileSync(invalidPackageGeneratedFile, originalInvalidPackageGeneratedContent)
  }
})

test('cli fails with multiple detected platforms without explicit platform', { concurrency: false }, () => {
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

test('cli uses package.json overrides for config directory and miniprogramRoot', { concurrency: false }, () => {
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

test('cli fails when use-package-version is enabled but package.json has no version', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    [
      '--experimental-strip-types',
      'src/cli.ts',
      'generate',
      '--env',
      'dev',
      '--pkg', 'version',
      '--cwd',
      noVersionFixtureRoot,
    ],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /package\.json.*version|version.*package\.json/i)
})

test('cli fails when use-package-version is enabled but package.json is missing', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    [
      '--experimental-strip-types',
      'src/cli.ts',
      'generate',
      '--env',
      'dev',
      '--pkg', 'version',
      '--cwd',
      missingPackageFixtureRoot,
    ],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /package\.json.*version|version.*package\.json/i)
})

test('cli fails when use-package-version is enabled but package.json is invalid JSON', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    [
      '--experimental-strip-types',
      'src/cli.ts',
      'generate',
      '--env',
      'dev',
      '--pkg', 'version',
      '--cwd',
      invalidPackageFixtureRoot,
    ],
    {
      cwd: repoRoot,
      encoding: 'utf8',
    },
  )

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /package\.json.*version|version.*package\.json/i)
})

test('--output flag missing value throws clear error', () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--output', '--cwd', '/tmp'],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 1)
  assert.ok(result.stderr.includes('--output requires a path argument'), result.stderr)
})

test('--pkg flag missing value throws clear error', () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--pkg', '--cwd', '/tmp'],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 1)
  assert.ok(result.stderr.includes('--pkg requires a field argument'), result.stderr)
})
