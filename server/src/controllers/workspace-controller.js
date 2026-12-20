import * as workspaceService from '../services/workspace-service.js';

export async function getSettings(req, res) {
  const settings = await workspaceService.getWorkspaceSettings(req.user.workspace);
  res.status(200).json({ data: settings });
}

export async function updateSettings(req, res) {
  const settings = await workspaceService.updateWorkspaceSettings(req.user.workspace, req.body);
  res.status(200).json({ data: settings });
}
