import { User } from '../models/user.js';
import { AppError } from '../utils/app-error.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt.js';
import { asyncHandler } from './async-handler.js';

async function authenticate(req, allowPendingRotation = false) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const decoded = verifyAuthToken(token);
  const user = await User.findById(decoded.userId).select('-passwordHash').lean();
  if (!user || (decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  if (user.mustChangePassword && !allowPendingRotation) {
    throw new AppError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password to access the workspace.'
    );
  }

  req.user = {
    id: user._id.toString(),
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    workspace: user.workspace,
  };
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  await authenticate(req);
  next();
});

// Only session inspection and password rotation may use a restricted session.
export const requireSession = asyncHandler(async (req, _res, next) => {
  await authenticate(req, true);
  next();
});

export function requireRole(...roles) {
  return function checkRole(req, _res, next) {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions'));
    }

    return next();
  };
}
