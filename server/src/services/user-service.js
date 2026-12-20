import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.js';
import { AppError } from '../utils/app-error.js';
import { buildPaginationMeta } from '../utils/pagination.js';

const BCRYPT_ROUNDS = 10;

function formatUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    mustChangePassword: Boolean(user.mustChangePassword),
    workspace: user.workspace.toString(),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function generateTemporaryPassword() {
  // Guarantees >= 10 chars with both letters and numbers
  return `${crypto.randomBytes(6).toString('hex')}A1`;
}

export async function listUsers(workspaceId, { page, limit, skip }) {
  const filter = { workspace: workspaceId };
  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    items: users.map(formatUser),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function createMember(workspaceId, { name, email, password }) {
  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new AppError(409, 'CONFLICT', 'Email is already registered');
  }

  const wasGenerated = !password;
  const rawPassword = password || generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

  const user = await User.create({
    name,
    email,
    passwordHash,
    role: 'member',
    mustChangePassword: wasGenerated,
    workspace: workspaceId,
  });

  return {
    user: formatUser(user),
    ...(wasGenerated ? { temporaryPassword: rawPassword } : {}),
  };
}

export async function deleteUser(workspaceId, actingUserId, targetUserId) {
  const target = await User.findOne({ _id: targetUserId, workspace: workspaceId });
  if (!target) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (target._id.toString() === actingUserId.toString()) {
    throw new AppError(400, 'CANNOT_DELETE_SELF', 'You cannot delete your own account');
  }

  if (target.role === 'admin') {
    const adminCount = await User.countDocuments({ workspace: workspaceId, role: 'admin' });
    if (adminCount <= 1) {
      throw new AppError(400, 'LAST_ADMIN', 'Cannot delete the last admin in the workspace');
    }
  }

  await target.deleteOne();
}
