import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../types';

export function errorHandler(
  err: Error & { status?: number; details?: unknown },
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const status = err.status || 500;
  const errorResponse: ApiError = {
    message: err.message || 'Internal Server Error',
    status,
    details: err.details || undefined,
  };

  console.error(`[ERROR] ${status} - ${err.message}`);
  if (err.details) {
    console.error('[ERROR] Details:', JSON.stringify(err.details, null, 2));
  }

  res.status(status).json(errorResponse);
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    message: 'Route not found',
    status: 404,
  } as ApiError);
}
