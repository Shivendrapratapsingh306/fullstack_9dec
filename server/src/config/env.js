const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

module.exports = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGO_URI || '',
  useMemoryDb: process.env.USE_MEMORY_DB === 'true' || !process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET || 'teamup_dev_jwt_secret_change_me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'teamup_dev_refresh_secret_change_me',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  cloudinaryUrl: process.env.CLOUDINARY_URL || '',
  dailySwipeLimit: Number(process.env.DAILY_SWIPE_LIMIT || 100),
  deckCacheSeconds: Number(process.env.DECK_CACHE_SECONDS || 600),
  githubClientId: process.env.GITHUB_CLIENT_ID || '',
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET || '',
  nodeEnv: process.env.NODE_ENV || 'development',
};
