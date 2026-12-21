import * as userService from '../services/user-service.js';
import { parsePagination } from '../utils/pagination.js';

export async function listUsers(req, res) {
  const pagination = parsePagination(req.query);
  const { items, meta } = await userService.listUsers(req.user.workspace, pagination);
  res.status(200).json({ data: items, meta });
}

export async function createUser(req, res) {
  const result = await userService.createMember(req.user.workspace, req.body);
  res.set('Cache-Control', 'no-store');
  res.status(201).json({ data: result });
}

export async function deleteUser(req, res) {
  await userService.deleteUser(req.user.workspace, req.user.id, req.params.id);
  res.status(200).json({ data: { message: 'User deleted successfully' } });
}
