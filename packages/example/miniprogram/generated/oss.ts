const config = {
  "ossBaseUrl": "https://oss.example.com"
} as const

export type AppConfig = typeof config

export default config
