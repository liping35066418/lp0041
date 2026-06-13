import winston from 'winston'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const LOGS_DIR = path.resolve(__dirname, '../../logs')

const { combine, timestamp, printf, colorize, errors } = winston.format

const logFormat = printf(({ level, message, timestamp: ts, stack }) => {
  if (stack) {
    return `[${ts}] ${level}: ${message}\n${stack}`
  }
  return `[${ts}] ${level}: ${message}`
})

const baseFormat = combine(
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  logFormat,
)

const consoleFormat = combine(
  colorize(),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  logFormat,
)

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  defaultMeta: { service: 'outdoor-rental-api' },
  transports: [
    new winston.transports.Console({
      format: consoleFormat,
    }),
    new winston.transports.File({
      filename: path.join(LOGS_DIR, 'access.log'),
      level: 'info',
      format: baseFormat,
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: path.join(LOGS_DIR, 'error.log'),
      level: 'error',
      format: baseFormat,
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
})

export const auditLogger = winston.createLogger({
  level: 'info',
  format: baseFormat,
  transports: [
    new winston.transports.Console({
      format: consoleFormat,
    }),
    new winston.transports.File({
      filename: path.join(LOGS_DIR, 'audit.log'),
      format: baseFormat,
      maxsize: 10 * 1024 * 1024,
      maxFiles: 10,
    }),
  ],
})

export interface AuditLogData {
  userId?: number
  action: string
  resource?: string
  resourceId?: string | number
  ip?: string
  details?: Record<string, unknown>
}

export function logAudit(data: AuditLogData): void {
  const { userId, action, resource, resourceId, ip, details } = data
  auditLogger.info(
    JSON.stringify({
      userId,
      action,
      resource,
      resourceId,
      ip,
      details,
    }),
  )
}

export function auditLog(action: string, data: Record<string, unknown> = {}): void {
  auditLogger.info(
    JSON.stringify({
      action,
      ...data,
    }),
  )
}

export default logger
