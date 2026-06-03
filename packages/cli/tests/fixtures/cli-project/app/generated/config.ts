const config = {
  "env": "dev",
  "apiBaseUrl": "https://dev-api.example.com",
  "fixtureToken": "cli-dev-fixture"
} as const

export type AppConfig = typeof config

export default config
