const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const repoRoot = path.resolve(__dirname, '..')
const fixtureRoot = path.join(__dirname, 'fixtures/multi-output-project')

function cleanOutputDirs() {
  for (const dir of ['src/generated', 'sub/generated']) {
    const abs = path.join(fixtureRoot, dir)
    if (fs.existsSync(abs)) fs.rmSync(abs, { recursive: true })
  }
}

test.beforeEach(() => cleanOutputDirs())
test.after(() => cleanOutputDirs())

function readConfigFromFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8')
  const startMarker = 'const config = '
  const start = content.indexOf(startMarker)
  assert.ok(start >= 0, `${filePath} should contain a config declaration`)
  const payloadStart = content.indexOf('{', start + startMarker.length)
  assert.ok(payloadStart >= 0)
  let depth = 0, inString = false, escaped = false
  for (let i = payloadStart; i < content.length; i++) {
    const char = content[i]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') { inString = true; continue }
    if (char === '{') { depth++; continue }
    if (char === '}') { depth--; if (depth === 0) return JSON.parse(content.slice(payloadStart, i + 1)) }
  }
  assert.fail(`${filePath} should contain a complete config object`)
}

test('package.json outputs: writes to all configured directories', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const file1 = path.join(fixtureRoot, 'src/generated/buildconfig.ts')
  const file2 = path.join(fixtureRoot, 'sub/generated/buildconfig.ts')

  assert.ok(fs.existsSync(file1), 'src/generated/buildconfig.ts should exist')
  assert.ok(fs.existsSync(file2), 'sub/generated/buildconfig.ts should exist')

  const cfg1 = readConfigFromFile(file1)
  const cfg2 = readConfigFromFile(file2)
  assert.equal(cfg1.env, 'dev')
  assert.equal(cfg2.env, 'dev')
  assert.deepEqual(cfg1, cfg2)
})

test('--output flag overrides package.json outputs', { concurrency: false }, () => {
  // package.json has outputs: ["src/generated", "sub/generated"]
  // CLI passes only --output src/generated
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev',
     '--output', 'src/generated', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const file1 = path.join(fixtureRoot, 'src/generated/buildconfig.ts')
  const file2 = path.join(fixtureRoot, 'sub/generated/buildconfig.ts')

  assert.ok(fs.existsSync(file1), 'src/generated/buildconfig.ts should exist')
  assert.equal(fs.existsSync(file2), false, 'sub/generated should NOT be created when CLI overrides')
})

test('--output can be repeated for multiple directories', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev',
     '--output', 'src/generated', '--output', 'sub/generated', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)

  const file1 = path.join(fixtureRoot, 'src/generated/buildconfig.ts')
  const file2 = path.join(fixtureRoot, 'sub/generated/buildconfig.ts')

  assert.ok(fs.existsSync(file1))
  assert.ok(fs.existsSync(file2))
})

test('duplicate --output paths are deduplicated silently', { concurrency: false }, () => {
  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev',
     '--output', 'src/generated', '--output', 'src/generated', '--cwd', fixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.ok(fs.existsSync(path.join(fixtureRoot, 'src/generated/buildconfig.ts')))
})

test('default output directory used when no --output and no outputs in package.json', { concurrency: false }, () => {
  // use cli-project which has no outputs field
  const cliFixtureRoot = path.join(__dirname, 'fixtures/cli-project')
  const defaultBuildconfig = path.join(cliFixtureRoot, 'app/generated/buildconfig.ts')
  const originalContent = fs.existsSync(defaultBuildconfig) ? fs.readFileSync(defaultBuildconfig, 'utf8') : null

  const result = spawnSync(
    'node',
    ['--experimental-strip-types', 'src/cli.ts', 'generate', '--env', 'dev', '--cwd', cliFixtureRoot],
    { cwd: repoRoot, encoding: 'utf8' },
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.ok(fs.existsSync(defaultBuildconfig), 'default buildconfig.ts should exist')

  // restore
  if (originalContent === null) fs.unlinkSync(defaultBuildconfig)
  else fs.writeFileSync(defaultBuildconfig, originalContent)
})
