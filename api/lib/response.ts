import { type Response } from 'express'
import logger from './logger.js'

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
  pagination?: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export function success<T>(res: Response, data: T, status: number = 200): void {
  const response: ApiResponse<T> = { success: true, data }
  res.status(status).json(response)
}

export function successWithPagination<T>(
  res: Response,
  data: T,
  page: number,
  pageSize: number,
  total: number,
  status: number = 200,
): void {
  const totalPages = Math.ceil(total / pageSize)
  const response: ApiResponse<T> = {
    success: true,
    data,
    pagination: { page, pageSize, total, totalPages },
  }
  res.status(status).json(response)
}

export function fail(res: Response, error: string, status: number = 400): void {
  logger.warn(`API Error: ${error}`, { status })
  res.status(status).json({ success: false, error })
}

export function error(res: Response, error: unknown, status: number = 500): void {
  const message = error instanceof Error ? error.message : '服务器内部错误'
  logger.error('Server Error', { error: message, stack: error instanceof Error ? error.stack : undefined })
  res.status(status).json({ success: false, error: message })
}

export function notFound(res: Response, resource: string = '资源'): void {
  res.status(404).json({ success: false, error: `${resource}不存在` })
}

export function ok(res: Response, message: string = '操作成功'): void {
  res.status(200).json({ success: true, message })
}
