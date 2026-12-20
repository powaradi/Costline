import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const ALLOWED_ORIGIN = new URL(env.CLIENT_URL).origin;

function parseOrigin(headerValue) {
  try {
    return new URL(headerValue).origin;
  } catch {
    return null;
  }
}

export function csrfOriginGuard(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const fetchSite = req.headers['sec-fetch-site'];
  if (typeof fetchSite === 'string' && fetchSite.toLowerCase() === 'cross-site') {
    return next(new AppError(403, 'CSRF_BLOCKED', 'Cross-site request blocked'));
  }

  const originHeader = req.headers.origin;
  if (typeof originHeader === 'string' && originHeader.length > 0) {
    if (parseOrigin(originHeader) !== ALLOWED_ORIGIN) {
      return next(new AppError(403, 'CSRF_BLOCKED', 'Invalid request origin'));
    }
    return next();
  }

  const refererHeader = req.headers.referer;
  if (typeof refererHeader === 'string' && refererHeader.length > 0) {
    if (parseOrigin(refererHeader) !== ALLOWED_ORIGIN) {
      return next(new AppError(403, 'CSRF_BLOCKED', 'Invalid request referer'));
    }
  }

  return next();
}
