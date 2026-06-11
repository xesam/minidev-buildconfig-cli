import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import {
  detectLang,
  detectPlatformCandidates,
  type DetectedPlatformCandidate,
  type Lang,
  type PlatformId,
} from './detect-platform.ts'
import { loadAllEnvConfigs } from './load-env-config.ts'
import { loadUserConfig, loadMiniprogramPackageVersion } from './load-user-config.ts'
import { resolveBuildConfigOutput, resolveNamedOutput } from './resolve-output.ts'

function renderTsModule(config: Record<string, unknown>) {
  return `const config = ${JSON.stringify(config, null, 2)} as const

export type AppConfig = typeof config

export default config
`
}

function renderJsModule(config: Record<string, unknown>) {
  return `const config = ${JSON.stringify(config, null, 2)}

module.exports = config
`
}

function renderConfigModule(config: Record<string, unknown>, lang: Lang) {
  return lang === 'ts' ? renderTsModule(config) : renderJsModule(config)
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

const KNOWN_PKG_FIELDS = ['version'] as const

async function generateBuildConfig(options: {
  cwd: string
  env: string
  miniprogramRoot: string
  lang: Lang
  version?: string
}) {
  const buildConfig: Record<string, unknown> = { env: options.env }
  if (options.version !== undefined) {
    buildConfig.version = options.version
  }

  const { outputFile, outputPath } = resolveBuildConfigOutput({
    cwd: options.cwd,
    miniprogramRoot: options.miniprogramRoot,
    lang: options.lang,
  })
  const content = renderConfigModule(buildConfig, options.lang)

  await mkdir(path.dirname(outputPath), { recursive: true })
  await writeFile(outputPath, content)

  return { configName: 'buildconfig', outputFile, outputPath }
}

export async function generateConfig(options: {
  cwd?: string
  env: string
  platform?: string
  miniprogramRoot?: string
  output?: string
  lang?: Lang
  pkgFields?: string[]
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

  const outputs: GeneratedOutput[] = []

  const pkgFields = options.pkgFields ?? []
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

  const buildOutput = await generateBuildConfig({
    cwd,
    env: options.env,
    miniprogramRoot,
    lang,
    version: pkgVersion,
  })
  outputs.push(buildOutput)

  // Strip env and version from namespace configs — they belong exclusively in buildconfig.ts
  for (const [configName, configData] of Object.entries(envConfigs)) {
    const { env: _, version: __, ...namespaceConfig } = configData
    const { outputFile, outputPath } = resolveNamedOutput({
      cwd,
      miniprogramRoot,
      configName,
      lang,
    })
    const content = renderConfigModule(namespaceConfig, lang)

    await mkdir(path.dirname(outputPath), { recursive: true })
    await writeFile(outputPath, content)

    outputs.push({ configName, outputFile, outputPath })
  }

  return {
    cwd,
    env: options.env,
    platform: platform ?? detectedCandidate?.platform,
    miniprogramRoot,
    lang,
    outputs,
  }
}
