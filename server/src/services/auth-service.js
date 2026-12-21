import bcrypt from 'bcryptjs';
import { Workspace } from '../models/workspace.js';
import { User } from '../models/user.js';
import { AppError } from '../utils/app-error.js';
import { signAuthToken } from '../utils/jwt.js';

const BCRYPT_ROUNDS = 10;

function formatUserResponse(user, workspaceDoc) {
  const workspace =
    workspaceDoc && workspaceDoc._id
      ? {
          id: workspaceDoc._id.toString(),
          name: workspaceDoc.name,
          currency: workspaceDoc.currency,
        }
      : user.workspace.toString();

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    mustChangePassword: Boolean(user.mustChangePassword),
    workspace,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function registerUser({ name, email, password, workspaceName }) {
  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new AppError(409, 'CONFLICT', 'Email is already registered');
  }

  const workspace = await Workspace.create({
    name: workspaceName,
    currency: 'INR',
  });

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      workspace: workspace._id,
    });
  } catch (err) {
    // Clean up newly created workspace if user creation fails (e.g. race-condition duplicate email)
    await Workspace.deleteOne({ _id: workspace._id });
    throw err;
  }

  const token = signAuthToken({
    userId: user._id.toString(),
    workspaceId: workspace._id.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  });

  return {
    token,
    user: formatUserResponse(user, workspace),
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).populate('workspace', 'name currency');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (!user.workspace) {
    throw new AppError(401, 'UNAUTHORIZED', 'Workspace no longer exists');
  }

  const token = signAuthToken({
    userId: user._id.toString(),
    workspaceId: user.workspace._id.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  });

  return {
    token,
    user: formatUserResponse(user, user.workspace),
  };
}

export async function revokeUserTokens(userId) {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const passwordMatches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!passwordMatches) {
    // Use 400 (not 401) so an authenticated user isn't logged out by the client 401 interceptor
    throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
  }

  if (newPassword === currentPassword) {
    throw new AppError(
      422,
      'VALIDATION_ERROR',
      'New password must be different from your current password',
      [
        {
          path: 'newPassword',
          message: 'New password must be different from your current password',
        },
      ]
    );
  }

  const nextHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        passwordHash: nextHash,
        mustChangePassword: false,
      },
      $inc: { tokenVersion: 1 },
    }
  );
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId)
    .populate('workspace', 'name currency')
    .select('-passwordHash');

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  return formatUserResponse(user, user.workspace);
}
