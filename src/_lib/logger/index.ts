import 'server-only'
import { createLogger } from '@beehivesud/beehive-utils/server'
import { validateEnv } from '@beehivesud/beehive-utils'

const env = validateEnv()

export const logger = createLogger({
  appName: env.APP_NAME,
  level: env.LOG_LEVEL,
  logDir: env.LOG_DIR,
  enableConsole: env.LOG_CONSOLE,
  enableFile: env.LOG_FILE,
})
