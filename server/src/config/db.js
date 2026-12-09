const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

/**
 * Connects Mongoose to either a configured MongoDB URI or an embedded
 * MongoMemoryServer instance when local/cloud MongoDB is unavailable.
 */
async function connectDb(options = {}) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const useVolatileMemory = Boolean(options.volatileMemory);

  if (!useVolatileMemory && env.mongoUri) {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    return mongoose.connection;
  }

  const { MongoMemoryServer } = require('mongodb-memory-server');
  if (useVolatileMemory) {
    memoryServer = await MongoMemoryServer.create();
  } else {
    const dbPath = path.resolve(__dirname, '../../.mongodb-data');
    if (!fs.existsSync(dbPath)) {
      fs.mkdirSync(dbPath, { recursive: true });
    }
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbPath,
        storageEngine: 'wiredTiger',
      },
    });
  }

  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log(`[db] Connected to embedded MongoDB (${useVolatileMemory ? 'in-memory' : 'persistent local'})`);
  return mongoose.connection;
}

async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = {
  connectDb,
  disconnectDb,
  isUsingMemoryDb: () => Boolean(memoryServer),
};
