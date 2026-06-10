import path from 'node:path'

function normalizeRelativePath(value: string) {
  const normalized = value.replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/\/+$/, '')
  return normalized.length > 0 ? normalized : ''
}

export function resolveOutput(options: {
  cwd: string
  miniprogramRoot: string
  output?: string
}) {
  const miniprogramRoot = normalizeRelativePath(options.miniprogramRoot)
  const output = normalizeRelativePath(options.output ?? 'generated/config.ts')
  const outputFile = path.posix.join(miniprogramRoot, output)

  return {
    outputFile,
    outputPath: path.resolve(options.cwd, outputFile),
  }
}

export function resolveBuildConfigOutput(options: {
  cwd: string
  miniprogramRoot: string
  lang?: 'ts' | 'js'
}) {
  return resolveNamedOutput({ ...options, configName: 'buildconfig' })
}

export function resolveNamedOutput(options: {
  cwd: string
  miniprogramRoot: string
  configName: string
  lang?: 'ts' | 'js'
}) {
  const miniprogramRoot = normalizeRelativePath(options.miniprogramRoot)
  const ext = options.lang ?? 'ts'
  const outputFile = path.posix.join(miniprogramRoot, 'generated', `${options.configName}.${ext}`)

  return {
    outputFile,
    outputPath: path.resolve(options.cwd, outputFile),
  }
}
