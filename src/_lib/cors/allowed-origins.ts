let cachedOrigins: readonly string[] | null = null

export const getAllowedOrigins = (): readonly string[] => {
  if (!cachedOrigins) {
    const corsOrigins = (process.env.CORS_ALLOWED_ORIGINS || '').split(',').filter(Boolean)
    const appOrigin = process.env.BETTER_AUTH_URL
    cachedOrigins = appOrigin ? [appOrigin, ...corsOrigins] : corsOrigins
  }
  return cachedOrigins
}
