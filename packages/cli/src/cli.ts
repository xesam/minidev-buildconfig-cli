#!/usr/bin/env node

import path from 'node:path'
import { generateConfig } from './core/generate-config.ts'
import type { Format, Lang } from './core/detect-platform.ts'

type CliOptions = {
  env?: string
  cwd?: string
  platform?: string
  miniprogramRoot?: string
  output?: string[]
  lang?: Lang
  format?: Format
  pkgFields?: string[]
  build?: boolean
}

function printUsage() {
  console.error('Usage: minidev-buildconfig generate --env <env> [--cwd <path>] [--lang ts|js] [--format cjs|esm] [--pkg <fields> ...] [--build] [--output <path> ...]')
}

function requireFlagValue(value: string | undefined, message: string): string {
  if (!value || value.startsWith('--')) {
    throw new Error(message)
  }
  return value
}

function parseGenerateArgs(argv: string[]) {
  const options: CliOptions = {}

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    const value = argv[index + 1]

    if (arg === '--env') {
      options.env = value
      index += 1
      continue
    }

    if (arg === '--cwd') {
      options.cwd = value
      index += 1
      continue
    }

    if (arg === '--platform') {
      options.platform = value
      index += 1
      continue
    }

    if (arg === '--miniprogramRoot') {
      options.miniprogramRoot = value
      index += 1
      continue
    }

    if (arg === '--output') {
      const outputPath = requireFlagValue(value, '--output requires a path argument')
      if (!options.output) options.output = []
      options.output.push(outputPath)
      index += 1
      continue
    }

    if (arg === '--lang') {
      if (value !== 'ts' && value !== 'js') {
        throw new Error(`Invalid --lang: ${value}. Must be ts or js.`)
      }
      options.lang = value
      index += 1
      continue
    }

    if (arg === '--format') {
      if (value !== 'cjs' && value !== 'esm') {
        throw new Error(`Invalid --format: ${value}. Must be cjs or esm.`)
      }
      options.format = value
      index += 1
      continue
    }

    if (arg === '--pkg') {
      const fieldsValue = requireFlagValue(value, '--pkg requires a field argument')
      if (!options.pkgFields) options.pkgFields = []
      options.pkgFields.push(...fieldsValue.split(',').map((f) => f.trim()).filter(Boolean))
      index += 1
      continue
    }

    if (arg === '--build') {
      options.build = true
      continue
    }

    throw new Error(`Unknown argument: ${arg}`)
  }

  if (!options.env) {
    throw new Error('Missing required option: --env')
  }

  return options as CliOptions & { env: string }
}

async function main() {
  const [, , command, ...rest] = process.argv

  if (command !== 'generate') {
    printUsage()
    process.exitCode = 1
    return
  }

  try {
    const options = parseGenerateArgs(rest)
    const result = await generateConfig(options)
    console.log(`Generated configs for ${result.env}:`)
    if (result.outputDirs.length === 1) {
      for (const output of result.outputs) {
        console.log(`  ${output.configName}: ${output.outputPath}`)
      }
    } else {
      for (const dir of result.outputDirs) {
        console.log(`  ${path.relative(result.cwd, dir)}`)
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(message)
    process.exitCode = 1
  }
}

void main()
