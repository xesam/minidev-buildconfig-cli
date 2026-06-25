import { readFile } from 'node:fs/promises'
import path from 'node:path'

export type Lang = 'ts' | 'js'

export type UserConfig = {
  configDir: string | undefined
  platform: string | undefined
  miniprogramRoot: string | undefined
  lang: Lang | undefined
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

  return {
    configDir: readOptionalString(rawConfig, 'configDir'),
    platform: readOptionalString(rawConfig, 'platform'),
    miniprogramRoot: readOptionalString(rawConfig, 'miniprogramRoot'),
    lang,
    packageVersion: typeof packageJson.version === 'string' ? packageJson.version : undefined,
    miniprogramPackagePath: readOptionalString(rawConfig, 'miniprogramPackagePath'),
    build: readOptionalBoolean(rawConfig, 'build'),
    outputs: readOptionalStringArray(rawConfig, 'outputs'),
  }
}

export async function loadMiniprogramPackageVersion(miniprogramPackagePath: string): Promise<string | undefined> {
  try {
    const content = await readFile(miniprogramPackagePath, 'utf8')
    const pkg = JSON.parse(content) as { version?: unknown }
    return typeof pkg.version === 'string' ? pkg.version : undefined
  } catch {
    return undefined
  }
}
