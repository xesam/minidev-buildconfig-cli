import { readFile } from 'node:fs/promises'
import path from 'node:path'

export type Lang = 'ts' | 'js'

export type UserConfig = {
  configDir: string | undefined
  platform: string | undefined
  miniprogramRoot: string | undefined
  lang: Lang | undefined
}

function readOptionalString(source: Record<string, unknown>, key: keyof UserConfig) {
  const value = source[key]
  return typeof value === 'string' ? value : undefined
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
      return {
        configDir: undefined,
        platform: undefined,
        miniprogramRoot: undefined,
        lang: undefined,
      }
    }

    throw error
  }

  const packageJson = JSON.parse(packageJsonContent) as {
    minidevBuildConfig?: Record<string, unknown>
  }
  const rawConfig = packageJson.minidevBuildConfig ?? {}

  const langValue = readOptionalString(rawConfig, 'lang')
  const lang = langValue === 'ts' || langValue === 'js' ? (langValue as Lang) : undefined

  return {
    configDir: readOptionalString(rawConfig, 'configDir'),
    platform: readOptionalString(rawConfig, 'platform'),
    miniprogramRoot: readOptionalString(rawConfig, 'miniprogramRoot'),
    lang,
  }
}
