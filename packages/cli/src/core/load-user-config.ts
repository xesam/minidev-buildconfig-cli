import { readFile } from 'node:fs/promises'
import path from 'node:path'

import type { Format } from './detect-platform.ts'

export type Lang = 'ts' | 'js'

export type UserConfig = {
  configDir: string | undefined
  platform: string | undefined
  miniprogramRoot: string | undefined
  lang: Lang | undefined
  format: Format | undefined
  packageVersion: string | undefined
  miniprogramPackagePath: string | undefined
  build: boolean
  outputs: string[] | undefined
}

function emptyUserConfig(): UserConfig {
  return {
    configDir: undefined,
    platform: undefined,
    miniprogramRoot: undefined,
    lang: undefined,
    format: undefined,
    packageVersion: undefined,
    miniprogramPackagePath: undefined,
    build: false,
    outputs: undefined,
  }
}

function readOptionalString(source: Record<string, unknown>, key: string) {
  const value = source[key]
  return typeof value === 'string' ? value : undefined
}

function readOptionalBoolean(source: Record<string, unknown>, key: string): boolean {
  return source[key] === true
}

function readOptionalStringArray(source: Record<string, unknown>, key: string): string[] | undefined {
  const value = source[key]
  if (!Array.isArray(value)) return undefined
  return value.every((item) => typeof item === 'string') ? value : undefined
}

export async function loadUserConfig(cwd: string): Promise<UserConfig> {
  const packageJsonPath = path.join(cwd, 'package.json')
  let packageJsonContent: string

  try {
    packageJsonContent = await readFile(packageJsonPath, 'utf8')
  } catch (error) {
    const errorCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? (error as { code?: unknown }).code
        : undefined

    if (errorCode === 'ENOENT') {
      return emptyUserConfig()
    }

    throw error
  }

  let packageJson: { minidevBuildConfig?: Record<string, unknown>; version?: unknown }
  try {
    packageJson = JSON.parse(packageJsonContent) as {
      minidevBuildConfig?: Record<string, unknown>
      version?: unknown
    }
  } catch {
    return emptyUserConfig()
  }
  const rawConfig = packageJson.minidevBuildConfig ?? {}

  const langValue = readOptionalString(rawConfig, 'lang')
  const lang = langValue === 'ts' || langValue === 'js' ? (langValue as Lang) : undefined

  const formatValue = readOptionalString(rawConfig, 'format')
  const format = formatValue === 'cjs' || formatValue === 'esm' ? (formatValue as Format) : undefined

  return {
    configDir: readOptionalString(rawConfig, 'configDir'),
    platform: readOptionalString(rawConfig, 'platform'),
    miniprogramRoot: readOptionalString(rawConfig, 'miniprogramRoot'),
    lang,
    format,
    packageVersion: typeof packageJson.version === 'string' ? packageJson.version : undefined,
    miniprogramPackagePath: readOptionalString(rawConfig, 'miniprogramPackagePath'),
    build: readOptionalBoolean(rawConfig, 'build'),
    outputs: readOptionalStringArray(rawConfig, 'outputs'),
  }
}

async function readJsonFile(filePath: string): Promise<Record<string, unknown> | undefined> {
  try {
    const content = await readFile(filePath, 'utf8')
    return JSON.parse(content) as Record<string, unknown>
  } catch {
    return undefined
  }
}

export async function loadMiniprogramPackageVersion(miniprogramPackagePath: string): Promise<string | undefined> {
  const pkg = await readJsonFile(miniprogramPackagePath)
  const version = pkg?.version
  return typeof version === 'string' ? version : undefined
}

/**
 * Reads the standard Node.js `"type"` field from a package.json file
 * (used as the convention-over-configuration signal for cjs/esm output format).
 */
export async function loadPackageModuleType(packageJsonPath: string): Promise<string | undefined> {
  const pkg = await readJsonFile(packageJsonPath)
  const type = pkg?.type
  return typeof type === 'string' ? type : undefined
}
