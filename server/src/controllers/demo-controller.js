import * as demoService from '../services/demo-service.js';

export async function seedDemo(req, res) {
  const result = await demoService.seedDemoData(req.user.workspace);
  res.status(201).json({ data: result });
}

export async function resetDemo(req, res) {
  const result = await demoService.resetDemoData(req.user.workspace);
  res.status(200).json({ data: result });
}
