import path from 'node:path'
import { access } from 'node:fs/promises'

export type PlatformId = 'wechat' | 'alipay' | 'tt'
export type Lang = 'ts' | 'js'
export type Format = 'cjs' | 'esm'

export type DetectedPlatform = {
  platform: PlatformId
  miniprogramRoot: string
}

export type DetectedPlatformCandidate = DetectedPlatform & {
  configFile: string
  configPath: string
}

type Detector = {
  platform: PlatformId
  configFile: string
}

export function normalizeMiniprogramRoot(value: unknown) {
  if (typeof value !== 'string') {
    return null
  }

  const normalized = value.replace(/\/+$/, '')
  return normalized.length > 0 ? normalized : null
}

export async function detectPlatformFromJsonFile(options: {
  cwd: string
  platform: PlatformId
  configFile: string
}): Promise<DetectedPlatformCandidate | null> {
  const configPath = path.join(options.cwd, options.configFile)

  let content: string

  try {
    const { readFile } = await import('node:fs/promises')
    content = await readFile(configPath, 'utf8')
  } catch (error) {
    const errorCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? (error as { code?: unknown }).code
        : undefined

    if (errorCode === 'ENOENT') {
      return null
    }

    throw error
  }

  const config = JSON.parse(content) as { miniprogramRoot?: unknown }
  const miniprogramRoot = normalizeMiniprogramRoot(config.miniprogramRoot)

  if (!miniprogramRoot) {
    return null
  }

  return {
    platform: options.platform,
    miniprogramRoot,
    configFile: options.configFile,
    configPath,
  }
}

// Conflict resolution order is stable and explicit:
// WeChat first, then Alipay, then TT, matching current fixture expectations
// and giving downstream CLI code a deterministic candidate list for messages.
const PLATFORM_DETECTORS: Detector[] = [
  { platform: 'wechat', configFile: 'project.config.json' },
  { platform: 'alipay', configFile: 'mini.project.json' },
  { platform: 'tt', configFile: 'project.tt.json' },
]

export async function detectPlatformCandidates(cwd: string): Promise<DetectedPlatformCandidate[]> {
  const candidates: DetectedPlatformCandidate[] = []

  for (const detector of PLATFORM_DETECTORS) {
    const candidate = await detectPlatformFromJsonFile({
      cwd,
      platform: detector.platform,
      configFile: detector.configFile,
    })

    if (candidate) {
      candidates.push(candidate)
    }
  }

  return candidates
}

export async function detectPlatforms(cwd: string): Promise<DetectedPlatform[]> {
  const candidates = await detectPlatformCandidates(cwd)
  return candidates.map(({ platform, miniprogramRoot }) => ({ platform, miniprogramRoot }))
}

/**
 * Detect project language by checking for app.ts vs app.js in miniprogramRoot.
 * Defaults to 'ts' if neither is found (assumes TypeScript project).
 */
export async function detectLang(options: {
  cwd: string
  miniprogramRoot: string
}): Promise<Lang> {
  const entries: string[] = []
  try {
    const appTsPath = path.join(options.cwd, options.miniprogramRoot, 'app.ts')
    await access(appTsPath)
    entries.push('ts')
  } catch {
    // app.ts not found
  }

  try {
    const appJsPath = path.join(options.cwd, options.miniprogramRoot, 'app.js')
    await access(appJsPath)
    entries.push('js')
  } catch {
    // app.js not found
  }

  if (entries.includes('ts')) return 'ts'
  if (entries.includes('js')) return 'js'
  return 'ts'
}
