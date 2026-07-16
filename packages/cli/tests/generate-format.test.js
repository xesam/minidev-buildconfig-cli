const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const repoRoot = path.resolve(__dirname, '..')

function runCli(args, cwd) {
  return spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', ...args],
    { cwd: repoRoot, encoding: 'utf8' },
  )
}

function withCleanFile(filePath, fn) {
  withCleanFiles([filePath], fn)
}

// Snapshots and restores every listed file, so a run that touches files beyond
// the one under test (e.g. buildconfig.js alongside api.js) never leaks into
// tracked fixtures.
function withCleanFiles(filePaths, fn) {
  const snapshots = filePaths.map((filePath) => ({
    filePath,
    existed: fs.existsSync(filePath),
    original: fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null,
  }))

  try {
    fn()
  } finally {
    for (const { filePath, existed, original } of snapshots) {
      if (existed) {
        fs.writeFileSync(filePath, original)
      } else if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
      }
    }
  }
}

test('cli defaults to cjs for js output when no signal is present', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/js-project')
  const generatedFile = path.join(fixtureRoot, 'miniprogram/generated/api.js')
  const buildconfigFile = path.join(fixtureRoot, 'miniprogram/generated/buildconfig.js')

  withCleanFiles([generatedFile, buildconfigFile], () => {
    const result = runCli(['--env', 'dev', '--cwd', fixtureRoot], fixtureRoot)
    assert.equal(result.status, 0, result.stderr || result.stdout)

    const content = fs.readFileSync(generatedFile, 'utf8')
    assert.match(content, /module\.exports = config/)
    assert.doesNotMatch(content, /export default/)
  })
})

test('cli --format esm overrides default cjs for js output', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/js-project')
  const generatedFile = path.join(fixtureRoot, 'miniprogram/generated/api.js')
  const buildconfigFile = path.join(fixtureRoot, 'miniprogram/generated/buildconfig.js')

  withCleanFiles([generatedFile, buildconfigFile], () => {
    const result = runCli(['--env', 'dev', '--cwd', fixtureRoot, '--format', 'esm'], fixtureRoot)
    assert.equal(result.status, 0, result.stderr || result.stdout)

    const content = fs.readFileSync(generatedFile, 'utf8')
    assert.match(content, /export default config/)
    assert.doesNotMatch(content, /module\.exports/)
    // esm .js output must not gain TS-only syntax
    assert.doesNotMatch(content, /as const/)
    assert.doesNotMatch(content, /export type/)
  })
})

test('cli --format is ignored for ts output (always export default + types)', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/ts-format-project')
  const generatedFile = path.join(fixtureRoot, 'app/generated/api.ts')
  const buildconfigFile = path.join(fixtureRoot, 'app/generated/buildconfig.ts')

  withCleanFile(generatedFile, () => {
    withCleanFile(buildconfigFile, () => {
      const result = runCli(['--env', 'dev', '--cwd', fixtureRoot, '--format', 'cjs'], fixtureRoot)
      assert.equal(result.status, 0, result.stderr || result.stdout)

      const content = fs.readFileSync(generatedFile, 'utf8')
      assert.match(content, /export default config/)
      assert.match(content, /export type AppConfig/)
      assert.doesNotMatch(content, /module\.exports/)
    })
  })
})

test('cli auto-detects esm from root package.json "type": "module"', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/esm-type-project')
  const generatedFile = path.join(fixtureRoot, 'miniprogram/generated/api.js')

  withCleanFile(generatedFile, () => {
    const buildconfigFile = path.join(fixtureRoot, 'miniprogram/generated/buildconfig.js')
    withCleanFile(buildconfigFile, () => {
      const result = runCli(['--env', 'dev', '--cwd', fixtureRoot], fixtureRoot)
      assert.equal(result.status, 0, result.stderr || result.stdout)

      const content = fs.readFileSync(generatedFile, 'utf8')
      assert.match(content, /export default config/)
      assert.doesNotMatch(content, /module\.exports/)
    })
  })
})

test('cli --format cjs overrides package.json "type": "module" auto-detection', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/esm-type-project')
  const generatedFile = path.join(fixtureRoot, 'miniprogram/generated/api.js')

  withCleanFile(generatedFile, () => {
    const buildconfigFile = path.join(fixtureRoot, 'miniprogram/generated/buildconfig.js')
    withCleanFile(buildconfigFile, () => {
      const result = runCli(['--env', 'dev', '--cwd', fixtureRoot, '--format', 'cjs'], fixtureRoot)
      assert.equal(result.status, 0, result.stderr || result.stdout)

      const content = fs.readFileSync(generatedFile, 'utf8')
      assert.match(content, /module\.exports = config/)
    })
  })
})

test('minidevBuildConfig.format overrides a conflicting package.json "type" field', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/format-config-project')
  const generatedFile = path.join(fixtureRoot, 'miniprogram/generated/api.js')

  withCleanFile(generatedFile, () => {
    const buildconfigFile = path.join(fixtureRoot, 'miniprogram/generated/buildconfig.js')
    withCleanFile(buildconfigFile, () => {
      // package.json has "type": "commonjs" but minidevBuildConfig.format is "esm" —
      // the explicit config field must win over the convention signal.
      const result = runCli(['--env', 'dev', '--cwd', fixtureRoot], fixtureRoot)
      assert.equal(result.status, 0, result.stderr || result.stdout)

      const content = fs.readFileSync(generatedFile, 'utf8')
      assert.match(content, /export default config/)
      assert.doesNotMatch(content, /module\.exports/)
    })
  })
})

test('format auto-detection prefers miniprogramRoot/package.json over root package.json', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/mini-type-project')
  const generatedFile = path.join(fixtureRoot, 'miniprogram/generated/api.js')

  withCleanFile(generatedFile, () => {
    const buildconfigFile = path.join(fixtureRoot, 'miniprogram/generated/buildconfig.js')
    withCleanFile(buildconfigFile, () => {
      // root package.json: "type": "commonjs"; miniprogram/package.json: "type": "module"
      const result = runCli(['--env', 'dev', '--cwd', fixtureRoot], fixtureRoot)
      assert.equal(result.status, 0, result.stderr || result.stdout)

      const content = fs.readFileSync(generatedFile, 'utf8')
      assert.match(content, /export default config/)
      assert.doesNotMatch(content, /module\.exports/)
    })
  })
})

test('cli rejects invalid --format value', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures/js-project')
  const result = runCli(['--env', 'dev', '--cwd', fixtureRoot, '--format', 'umd'], fixtureRoot)

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Invalid --format: umd/)
})
