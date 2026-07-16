import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import {
  detectLang,
  detectPlatformCandidates,
  type DetectedPlatformCandidate,
  type Format,
  type Lang,
  type PlatformId,
} from './detect-platform.ts'
import { loadAllEnvConfigs } from './load-env-config.ts'
import { loadUserConfig, loadMiniprogramPackageVersion, loadPackageModuleType } from './load-user-config.ts'

function renderTsModule(config: Record<string, unknown>) {
  return `const config = ${JSON.stringify(config, null, 2)} as const

export type AppConfig = typeof config

export default config
`
}

function renderCjsModule(config: Record<string, unknown>) {
  return `const config = ${JSON.stringify(config, null, 2)}

module.exports = config
`
}

function renderEsmModule(config: Record<string, unknown>) {
  return `const config = ${JSON.stringify(config, null, 2)}

export default config
`
}

function renderConfigModule(config: Record<string, unknown>, lang: Lang, format: Format) {
  if (lang === 'ts') return renderTsModule(config)
  return format === 'esm' ? renderEsmModule(config) : renderCjsModule(config)
}

/**
 * Resolves the module format (cjs/esm) for `.js` output, following the same
 * convention-over-configuration priority as the rest of the CLI:
 *   1. explicit CLI --format
 *   2. minidevBuildConfig.format
 *   3. the standard package.json "type" field (checked along the same
 *      miniprogramPackagePath > miniprogramRoot/package.json > root package.json
 *      chain used for version resolution)
 *   4. default: cjs
 */
async function resolveFormat(options: {
  cwd: string
  miniprogramRoot: string
  explicitFormat?: Format
  userConfigFormat?: Format
  miniprogramPackagePath?: string
}): Promise<Format> {
  if (options.explicitFormat) return options.explicitFormat
  if (options.userConfigFormat) return options.userConfigFormat

  let moduleType: string | undefined
  if (options.miniprogramPackagePath) {
    moduleType = await loadPackageModuleType(options.miniprogramPackagePath)
  } else if (options.miniprogramRoot) {
    const miniPkgPath = path.join(options.cwd, options.miniprogramRoot, 'package.json')
    moduleType = await loadPackageModuleType(miniPkgPath)
  }

  if (moduleType === undefined) {
    const rootPkgPath = path.join(options.cwd, 'package.json')
    moduleType = await loadPackageModuleType(rootPkgPath)
  }

  return moduleType === 'module' ? 'esm' : 'cjs'
}

function resolveCandidate(options: {
  candidates: DetectedPlatformCandidate[]
  platform?: string
}) {
  const requestedPlatform = options.platform as PlatformId | undefined
  const matchingCandidates = requestedPlatform
    ? options.candidates.filter((candidate) => candidate.platform === requestedPlatform)
    : options.candidates

  if (matchingCandidates.length === 1) {
    return matchingCandidates[0]
  }

  if (matchingCandidates.length > 1) {
    const platforms = matchingCandidates.map((candidate) => candidate.platform).join(', ')
    throw new Error(`Multiple platforms detected: ${platforms}. Pass --platform <name> to disambiguate.`)
  }

  if (requestedPlatform) {
    throw new Error(`Unable to detect platform: ${requestedPlatform}`)
  }

  throw new Error('Unable to detect miniprogramRoot. Set minidevBuildConfig.miniprogramRoot in package.json.')
}

export type GeneratedOutput = {
  configName: string
  outputFile: string
  outputPath: string
}

async function resolveBuildNumber(existingOutputPath: string): Promise<string> {
  const now = new Date()
  const today = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`

  try {
    const content = await readFile(existingOutputPath, 'utf8')
    const match = content.match(/"build":\s*"(\d{8})\.(\d+)"/)
    if (match) {
      const [, existingDate, existingCount] = match
      if (existingDate === today) {
        return `${today}.${Number(existingCount) + 1}`
      }
    }
  } catch {
    // file does not exist or is unreadable — treat as first build of the day
  }

  return `${today}.1`
}

const KNOWN_PKG_FIELDS = ['version'] as const

async function generateBuildConfig(options: {
  env: string
  lang: Lang
  format: Format
  outputFile: string
  outputPath: string
  version?: string
  buildNumber?: string
}) {
  const buildConfig: Record<string, unknown> = { env: options.env }
  if (options.version !== undefined) {
    buildConfig.version = options.version
  }
  if (options.buildNumber !== undefined) {
    buildConfig.build = options.buildNumber
  }

  const content = renderConfigModule(buildConfig, options.lang, options.format)

  await mkdir(path.dirname(options.outputPath), { recursive: true })
  await writeFile(options.outputPath, content)

  return { configName: 'buildconfig', outputFile: options.outputFile, outputPath: options.outputPath }
}

export async function generateConfig(options: {
  cwd?: string
  env: string
  platform?: string
  miniprogramRoot?: string
  output?: string[]
  lang?: Lang
  format?: Format
  pkgFields?: string[]
  build?: boolean
}) {
  const cwd = options.cwd ?? process.cwd()
  const userConfig = await loadUserConfig(cwd)
  const envConfigs = await loadAllEnvConfigs({
    cwd,
    env: options.env,
    configDir: userConfig.configDir,
  })
  const candidates = await detectPlatformCandidates(cwd)

  const platform = options.platform ?? userConfig.platform
  const explicitMiniprogramRoot = options.miniprogramRoot ?? userConfig.miniprogramRoot
  const miniprogramRoot =
    explicitMiniprogramRoot ??
    resolveCandidate({
      candidates,
      platform,
    }).miniprogramRoot
  const detectedCandidate =
    candidates.find((candidate) => candidate.miniprogramRoot === miniprogramRoot) ??
    (platform
      ? candidates.find((candidate) => candidate.platform === platform)
      : undefined)

  const lang =
    options.lang ??
    userConfig.lang ??
    (await detectLang({ cwd, miniprogramRoot }))

  // format only matters for .js output — .ts always uses export default syntax
  const format: Format =
    lang === 'js'
      ? await resolveFormat({
          cwd,
          miniprogramRoot,
          explicitFormat: options.format,
          userConfigFormat: userConfig.format,
          miniprogramPackagePath: userConfig.miniprogramPackagePath,
        })
      : 'cjs'

  const defaultOutputDir = path.resolve(cwd, miniprogramRoot, 'generated')
  const rawOutputDirs: string[] = options.output ?? userConfig.outputs ?? [defaultOutputDir]

  const seen = new Set<string>()
  const outputDirs: string[] = []
  for (const dir of rawOutputDirs) {
    const abs = path.resolve(cwd, dir)
    if (!seen.has(abs)) {
      seen.add(abs)
      outputDirs.push(abs)
    }
  }

  const pkgFields = [...new Set(options.pkgFields ?? [])]
  for (const field of pkgFields) {
    if (!(KNOWN_PKG_FIELDS as readonly string[]).includes(field)) {
      throw new Error(`Unknown --pkg field: ${field}. Supported: ${KNOWN_PKG_FIELDS.join(', ')}`)
    }
  }

  let pkgVersion: string | undefined
  if (pkgFields.includes('version')) {
    // Priority: miniprogramPackagePath > miniprogramRoot/package.json > root package.json
    if (userConfig.miniprogramPackagePath) {
      pkgVersion = await loadMiniprogramPackageVersion(userConfig.miniprogramPackagePath)
    } else if (miniprogramRoot) {
      const miniPkgPath = path.join(cwd, miniprogramRoot, 'package.json')
      pkgVersion = await loadMiniprogramPackageVersion(miniPkgPath)
    }
    if (pkgVersion === undefined) {
      pkgVersion = userConfig.packageVersion
    }
    if (pkgVersion === undefined || pkgVersion.trim().length === 0) {
      throw new Error(`package.json version must be a non-empty string. Set it in root or miniprogramRoot/package.json, or via minidevBuildConfig.miniprogramPackagePath.`)
    }
  }

  const buildEnabled = options.build === true || userConfig.build === true
  let buildNumber: string | undefined
  if (buildEnabled && outputDirs.length > 0) {
    const firstBuildConfigPath = path.join(outputDirs[0], `buildconfig.${lang}`)
    buildNumber = await resolveBuildNumber(firstBuildConfigPath)
  }

  const outputs: GeneratedOutput[] = []

  for (const outputDir of outputDirs) {
    const buildConfigOutputPath = path.join(outputDir, `buildconfig.${lang}`)
    const buildConfigOutputFile = path.relative(cwd, buildConfigOutputPath).replace(/\\/g, '/')

    const buildOutput = await generateBuildConfig({
      env: options.env,
      lang,
      format,
      outputFile: buildConfigOutputFile,
      outputPath: buildConfigOutputPath,
      version: pkgVersion,
      buildNumber,
    })

    if (outputDir === outputDirs[0]) {
      outputs.push(buildOutput)
    }

    // Strip env and version from namespace configs — they belong exclusively in buildconfig.ts
    for (const [configName, configData] of Object.entries(envConfigs)) {
      const { env: _, version: __, ...namespaceConfig } = configData
      const outputPath = path.join(outputDir, `${configName}.${lang}`)
      const outputFile = path.relative(cwd, outputPath).replace(/\\/g, '/')
      const content = renderConfigModule(namespaceConfig, lang, format)

      await mkdir(outputDir, { recursive: true })
      await writeFile(outputPath, content)

      if (outputDir === outputDirs[0]) {
        outputs.push({ configName, outputFile, outputPath })
      }
    }
  }

  return {
    cwd,
    env: options.env,
    platform: platform ?? detectedCandidate?.platform,
    miniprogramRoot,
    lang,
    format,
    outputs,
    outputDirs,
  }
}
