import 'dotenv/config';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 5000);

async function start() {
  try {
    await connectDatabase();
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`SafeRoute API listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start SafeRoute API:', err.message);
    process.exit(1);
  }
}

start();
