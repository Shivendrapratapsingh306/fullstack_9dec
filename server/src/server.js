const http = require('http');
const env = require('./config/env');
const { connectDb } = require('./config/db');
const { createApp } = require('./app');
const { initSocketServer } = require('./realtime');
const { User } = require('./models');
const { seedDatabase } = require('../scripts/seed');

async function startServer() {
  await connectDb();

  // Auto-seed realistic demo crowd if database is empty (first boot)
  const existingUsers = await User.countDocuments();
  if (existingUsers === 0) {
    console.log('[server] Empty database detected — seeding 150 builders, 2 events, teams & matches...');
    await seedDatabase({ reset: false });
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer);
  app.set('io', io);

  httpServer.listen(env.port, () => {
    console.log(`[server] TeamUp API + Socket.io listening on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[server] Failed to start:', err);
  process.exit(1);
});
