import mongoose from 'mongoose';
import { env } from './env.js';

function maskMongoUri(uri) {
  return uri.replace(/\/\/([^:@/]+):([^@/]+)@/, '//$1:***@');
}

export async function connectDb(uri = env.MONGODB_URI) {
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    return mongoose.connection;
  } catch (err) {
    const safeUri = maskMongoUri(uri);
    throw new Error(
      `Database connection failed for "${safeUri}": ${err.message}. Ensure MongoDB is running and MONGODB_URI is valid.`
    );
  }
}

export async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
