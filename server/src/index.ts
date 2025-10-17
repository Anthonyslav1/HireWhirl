import 'dotenv/config';
import { env } from './config';
import app, { ensureInit } from './app';

// Start (local/dev runtime only)
const start = async () => {
  try {
    await ensureInit();
    app.listen(env.PORT, () => {
      console.log(`Server running on http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

start();
