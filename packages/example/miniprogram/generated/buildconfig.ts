const config = {
  "env": "release",
  "version": "2.0.0"
} as const

export type AppConfig = typeof config

export default config
