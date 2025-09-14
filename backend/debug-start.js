// 調試啟動腳本 - 找出崩潰點
console.log('🔍 Starting debug process...');

// 捕獲所有未處理的錯誤
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

try {
  console.log('📋 Step 1: Loading dependencies...');
  const express = require('express');
  console.log('✅ Express loaded');

  const cors = require('cors');
  console.log('✅ CORS loaded');

  const session = require('express-session');
  console.log('✅ Session loaded');

  const crypto = require('crypto');
  console.log('✅ Crypto loaded');

  const sqlite3 = require('sqlite3').verbose();
  console.log('✅ SQLite3 loaded');

  console.log('📋 Step 2: Loading routes...');
  const nftRoutes = require('./routes/nft');
  console.log('✅ NFT routes loaded');

  console.log('📋 Step 3: Creating Express app...');
  const app = express();
  const PORT = 3001;
  console.log('✅ Express app created');

  console.log('📋 Step 4: Setting up middleware...');
  app.use(cors({
    origin: 'http://localhost:5173',
    credentials: true
  }));
  console.log('✅ CORS middleware set');

  app.use(express.json());
  console.log('✅ JSON middleware set');

  app.use(session({
    secret: process.env.SESSION_SECRET || 'test-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false,
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000
    }
  }));
  console.log('✅ Session middleware set');

  console.log('📋 Step 5: Connecting to database...');
  const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) {
      console.error('❌ Database connection error:', err.message);
      process.exit(1);
    } else {
      console.log('✅ Database connected');

      console.log('📋 Step 6: Adding basic routes...');

      // Health check
      app.get('/health', (req, res) => {
        res.json({ status: 'OK', message: 'Debug server is running' });
      });

      console.log('📋 Step 7: Starting server...');
      app.listen(PORT, () => {
        console.log(`🎉 Server successfully started on port ${PORT}`);
        console.log(`📍 Health check: http://localhost:${PORT}/health`);
      });
    }
  });

} catch (error) {
  console.error('❌ Startup error:', error);
  process.exit(1);
}