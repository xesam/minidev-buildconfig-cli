import { detectPlatformFromJsonFile, type DetectedPlatformCandidate } from '../core/detect-platform.ts'

export async function detectAlipayProject(cwd: string): Promise<DetectedPlatformCandidate | null> {
  return detectPlatformFromJsonFile({
    cwd,
    platform: 'alipay',
    configFile: 'mini.project.json',
  })
}
