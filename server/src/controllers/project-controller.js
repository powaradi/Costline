import * as projectService from '../services/project-service.js';
import { parsePagination } from '../utils/pagination.js';

export async function listProjects(req, res) {
  const pagination = parsePagination(req.query);
  const { items, meta } = await projectService.listProjects(req.user.workspace, pagination);
  res.status(200).json({ data: items, meta });
}

export async function createProject(req, res) {
  const project = await projectService.createProject(req.user.workspace, req.body);
  res.status(201).json({ data: { project } });
}

export async function getProject(req, res) {
  const project = await projectService.getProjectById(req.user.workspace, req.params.id);
  res.status(200).json({ data: { project } });
}

export async function updateProject(req, res) {
  const project = await projectService.updateProject(req.user.workspace, req.params.id, req.body);
  res.status(200).json({ data: { project } });
}

export async function deleteProject(req, res) {
  await projectService.deleteProject(req.user.workspace, req.params.id);
  res.status(200).json({ data: { message: 'Project deleted successfully' } });
}
