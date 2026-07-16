import type { Dirent } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import JSON5 from 'json5'

type EnvConfig = Record<string, unknown>

function validateEnvName(env: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(env)) {
    throw new Error(`Invalid env: ${env}`)
  }
}

function extractConfigName(filename: string, env: string): string | null {
  // Pattern: <configName>.<env>.json5 → configName
  const suffix = `.${env}.json5`
  if (filename.endsWith(suffix)) {
    const prefix = filename.slice(0, -suffix.length)
    if (prefix.length > 0) {
      return prefix
    }
  }
  return null
}

export async function loadAllEnvConfigs(options: {
  cwd: string
  env: string
  configDir?: string
}): Promise<Record<string, EnvConfig>> {
  validateEnvName(options.env)

  const configDir = options.configDir ?? 'configs'
  const configDirPath = path.join(options.cwd, configDir)
  const configs: Record<string, EnvConfig> = {}

  let entries: Dirent[]
  try {
    entries = await readdir(configDirPath, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return configs
    }
    throw error
  }

  for (const entry of entries) {
    if (!entry.isFile()) continue
    const configName = extractConfigName(entry.name, options.env)
    if (configName === null) continue

    const configPath = path.join(configDirPath, entry.name)
    const configContent = await readFile(configPath, 'utf8')
    configs[configName] = JSON5.parse(configContent) as EnvConfig
  }

  return configs
}

/**
 * @deprecated Use loadAllEnvConfigs for multi-file config support.
 * Loads a single config file: <configDir>/<env>.json5
 */
export async function loadEnvConfig(options: {
  cwd: string
  env: string
  configDir?: string
}): Promise<EnvConfig> {
  validateEnvName(options.env)

  const configDir = options.configDir ?? 'configs'
  const configPath = path.join(options.cwd, configDir, `${options.env}.json5`)
  const configContent = await readFile(configPath, 'utf8')

  return JSON5.parse(configContent) as EnvConfig
}
