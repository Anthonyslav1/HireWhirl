import mongoose from 'mongoose';
import { env } from './config';

export async function initDb() {
  try {
    await mongoose.connect(env.MONGODB_URI);
    console.log('✓ Connected to MongoDB');
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
}

export function getDb() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error('DB not initialized');
  }
  return mongoose.connection;
}
