import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Alert } from '../src/models/alert.js';
import { Budget } from '../src/models/budget.js';
import { CostEntry } from '../src/models/cost-entry.js';
import { Project } from '../src/models/project.js';
import { Saving } from '../src/models/saving.js';
import { User } from '../src/models/user.js';
import { Workspace } from '../src/models/workspace.js';

let mongoServer;

export async function connectTestDb() {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
  await Promise.all([
    Workspace.init(),
    User.init(),
    Project.init(),
    CostEntry.init(),
    Budget.init(),
    Alert.init(),
    Saving.init(),
  ]);
}

export async function clearTestDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
}

export async function closeTestDb() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}
