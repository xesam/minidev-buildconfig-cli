const config = {
  "env": "release",
  "ossBaseUrl": "https://oss.example.com"
} as const

export type AppConfig = typeof config

export default config
