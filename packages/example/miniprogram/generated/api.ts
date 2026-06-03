const config = {
  "env": "release",
  "apiBaseUrl": "https://api.example.com"
} as const

export type AppConfig = typeof config

export default config
