import { detectPlatformFromJsonFile, type DetectedPlatformCandidate } from '../core/detect-platform.ts'

export async function detectWechatProject(cwd: string): Promise<DetectedPlatformCandidate | null> {
  return detectPlatformFromJsonFile({
    cwd,
    platform: 'wechat',
    configFile: 'project.config.json',
  })
}
