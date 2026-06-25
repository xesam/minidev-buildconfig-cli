const config = {
  "env": "dev",
  "version": "2.3.4"
} as const

export type AppConfig = typeof config

export default config
