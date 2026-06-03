import { detectPlatformFromJsonFile, type DetectedPlatformCandidate } from '../core/detect-platform.ts'

export async function detectTtProject(cwd: string): Promise<DetectedPlatformCandidate | null> {
  return detectPlatformFromJsonFile({
    cwd,
    platform: 'tt',
    configFile: 'project.tt.json',
  })
}
