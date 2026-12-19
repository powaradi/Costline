import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: {
          code: 'FILE_TOO_LARGE',
          message: 'Uploaded file exceeds the 2 MB size limit',
        },
      });
    }

    return res.status(400).json({
      error: {
        code: 'UPLOAD_ERROR',
        message: err.message,
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
  }

  if (err instanceof ZodError || err?.name === 'ZodError') {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details,
      },
    });
  }

  if (err?.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((item) => ({
      path: item.path,
      message: item.message,
    }));
    return res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details,
      },
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: `Invalid ${err.path || 'identifier'}`,
      },
    });
  }

  if (err?.code === 11000) {
    const fields = err.keyValue
      ? Object.keys(err.keyValue).filter((field) => field !== 'workspace')
      : [];
    let message = 'Duplicate value violates unique constraint';
    if (fields.includes('email')) {
      message = 'Email is already registered';
    } else if (fields.includes('name')) {
      message = 'A resource with this name already exists';
    }

    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message,
        ...(fields.length > 0 ? { details: { fields } } : {}),
      },
    });
  }

  if (
    err?.name === 'JsonWebTokenError' ||
    err?.name === 'TokenExpiredError' ||
    err?.name === 'NotBeforeError'
  ) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired authentication token',
      },
    });
  }

  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  }

  if (env.NODE_ENV !== 'test') {
    process.stderr.write(`Unhandled error: ${err?.stack || err?.message || err}\n`);
  }

  const message =
    env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err?.message || 'Internal server error';

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message,
    },
  });
}
