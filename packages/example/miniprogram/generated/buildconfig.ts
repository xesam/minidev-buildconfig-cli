const config = {
  "env": "release",
  "version": "1.0.0"
} as const

export type AppConfig = typeof config

export default config
