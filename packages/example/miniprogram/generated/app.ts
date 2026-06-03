const config = {
  "env": "release",
  "enableMock": false
} as const

export type AppConfig = typeof config

export default config
