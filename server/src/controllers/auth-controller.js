import * as authService from '../services/auth-service.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  verifyAuthToken,
} from '../utils/jwt.js';

export async function register(req, res) {
  const { token, user } = await authService.registerUser(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(201).json({ data: { user } });
}

export async function login(req, res) {
  const { token, user } = await authService.loginUser(req.body);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(200).json({ data: { user } });
}

export async function logout(req, res) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (token) {
    try {
      const decoded = verifyAuthToken(token);
      if (decoded?.userId) {
        await authService.revokeUserTokens(decoded.userId);
      }
    } catch {
      // Clear cookie even if the supplied token is already invalid or expired
    }
  }
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
  res.status(200).json({ data: { message: 'Logged out successfully' } });
}

export async function me(req, res) {
  const user = await authService.getCurrentUser(req.user.id);
  res.status(200).json({ data: { user } });
}

export async function changePassword(req, res) {
  await authService.changePassword(req.user.id, req.body);
  res.set('Cache-Control', 'no-store');
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
  res.status(200).json({ data: { message: 'Password changed. Please log in again.' } });
}
