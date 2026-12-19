import type { Request, Response, NextFunction } from 'express';
import type { ApiErrorResponse } from '@deploypulse/shared';
import { config } from '../config.js';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function errorHandler(
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Handle JSON body parser syntax errors
  if (err instanceof SyntaxError && 'status' in err && (err as { status: unknown }).status === 400) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON payload in request body.',
        timestamp: new Date().toISOString()
      }
    });
    return;
  }

  // Handle URI decoding errors (e.g. malformed %-escapes in parameters or URL)
  if (err instanceof URIError || (err as Error).name === 'URIError') {
    res.status(400).json({
      error: {
        code: 'INVALID_URI',
        message: 'Malformed URI encoding in request URL or parameter.',
        timestamp: new Date().toISOString()
      }
    });
    return;
  }

  // Handle SQLite busy / lock contention errors
  const errCode = (err as { code?: string }).code;
  if (errCode === 'SQLITE_BUSY' || errCode === 'SQLITE_LOCKED') {
    res.status(503).json({
      error: {
        code: 'DATABASE_LOCKED',
        message: 'The database is currently busy. Please retry shortly.',
        timestamp: new Date().toISOString()
      }
    });
    return;
  }

  const isAppError = err instanceof AppError;
  const statusCode = isAppError ? err.statusCode : 500;
  const code = isAppError ? err.code : 'INTERNAL_ERROR';
  const message = (config.nodeEnv === 'production' && !isAppError)
    ? 'An unexpected internal server error occurred.'
    : err.message || 'An unexpected error occurred.';

  const responseBody: ApiErrorResponse = {
    error: {
      code,
      message,
      details: isAppError ? err.details : undefined,
      timestamp: new Date().toISOString()
    }
  };

  if (!isAppError && config.nodeEnv !== 'test') {
    console.error('[UNHANDLED_ERROR]', err);
  }

  res.status(statusCode).json(responseBody);
}
