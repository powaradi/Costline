import { Budget } from '../models/budget.js';
import { CostEntry } from '../models/cost-entry.js';
import { Project } from '../models/project.js';
import { AppError } from '../utils/app-error.js';
import { buildPaginationMeta } from '../utils/pagination.js';

function formatProject(project) {
  return {
    id: project._id.toString(),
    workspace: project.workspace.toString(),
    name: project.name,
    description: project.description,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

export async function projectHasCosts(workspaceId, projectId) {
  const existing = await CostEntry.exists({ workspace: workspaceId, project: projectId });
  return Boolean(existing);
}

export async function listProjects(workspaceId, { page, limit, skip }) {
  const filter = { workspace: workspaceId };
  const [projects, total] = await Promise.all([
    Project.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Project.countDocuments(filter),
  ]);

  return {
    items: projects.map(formatProject),
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function createProject(workspaceId, { name, description }) {
  const project = await Project.create({
    workspace: workspaceId,
    name,
    description,
  });

  return formatProject(project);
}

export async function getProjectById(workspaceId, projectId) {
  const project = await Project.findOne({ _id: projectId, workspace: workspaceId }).lean();
  if (!project) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }

  return formatProject(project);
}

export async function updateProject(workspaceId, projectId, updates) {
  const project = await Project.findOneAndUpdate(
    { _id: projectId, workspace: workspaceId },
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();

  if (!project) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }

  return formatProject(project);
}

export async function deleteProject(workspaceId, projectId) {
  const project = await Project.findOne({ _id: projectId, workspace: workspaceId });
  if (!project) {
    throw new AppError(404, 'NOT_FOUND', 'Project not found');
  }

  const hasCosts = await projectHasCosts(workspaceId, projectId);
  if (hasCosts) {
    throw new AppError(
      409,
      'PROJECT_HAS_COSTS',
      'Cannot delete a project with existing cost entries'
    );
  }

  await project.deleteOne();
  await Budget.deleteMany({ workspace: workspaceId, project: projectId });
}
