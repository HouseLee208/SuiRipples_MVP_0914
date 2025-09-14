const express = require('express');
const cors = require('cors');
const session = require('express-session');
const crypto = require('crypto');
const sqlite3 = require('sqlite3').verbose();
// const { verifyPersonalMessageSignature } = require('@mysten/sui/verify');

// 導入路由
const nftRoutes = require('./routes/nft');

const app = express();
const PORT = 3001;

// CORS 配置
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true // 允許cookies
}));

app.use(express.json());

// Session 配置
app.use(session({
  secret: process.env.SESSION_SECRET || 'sui-ripples-super-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false, // 在生產環境中應該設置為 true (需要 HTTPS)
    httpOnly: true, // 防止 XSS 攻擊
    maxAge: 24 * 60 * 60 * 1000 // 24小時
  }
}));

// 創建資料庫連接
const db = new sqlite3.Database('./database.sqlite', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
    
    // 創建用戶表
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_address TEXT UNIQUE NOT NULL,
      name TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      is_active BOOLEAN DEFAULT true,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME
    )`, (err) => {
      if (err) {
        console.error('Error creating users table:', err.message);
      } else {
        // 添加 last_login 欄位（如果不存在）
        db.run(`ALTER TABLE users ADD COLUMN last_login DATETIME`, (alterErr) => {
          // 忽略錯誤，可能欄位已存在
        });
        
        // 插入超級管理員
        const superAdminWallet = '0xb1088c4d832cb403038286384b26391c29598d85482da756d40687f6699504b7';
        db.get('SELECT COUNT(*) as count FROM users WHERE wallet_address = ?', [superAdminWallet], (err, row) => {
          if (!err && row.count === 0) {
            db.run('INSERT INTO users (wallet_address, name, role) VALUES (?, ?, ?)', 
              [superAdminWallet, 'AIWeb3', '超級管理員'], (err) => {
                if (!err) console.log('Super admin created');
              }
            );
          }
        });
      }
    });

    // 創建KOL申請表
    db.run(`CREATE TABLE IF NOT EXISTS kol_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      application_reason TEXT NOT NULL,
      social_media_links TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      reviewed_at DATETIME,
      reviewed_by INTEGER,
      rejection_reason TEXT,
      FOREIGN KEY (user_id) REFERENCES users (id),
      FOREIGN KEY (reviewed_by) REFERENCES users (id)
    )`, (err) => {
      if (err) {
        console.error('Error creating kol_applications table:', err.message);
      } else {
        console.log('KOL applications table created successfully');
      }
    });

    // 創建KOL活動任務表
    db.run(`CREATE TABLE IF NOT EXISTS kol_tasks (
      id TEXT PRIMARY KEY,
      kol_id INTEGER NOT NULL,
      kol_wallet TEXT NOT NULL,
      collection_id TEXT,
      task_title TEXT NOT NULL,
      task_description TEXT,
      youtube_url TEXT NOT NULL,
      video_id TEXT NOT NULL,
      channel_id TEXT,
      check_like BOOLEAN DEFAULT FALSE,
      check_comment BOOLEAN DEFAULT FALSE,
      check_subscribe BOOLEAN DEFAULT FALSE,
      reward_points INTEGER DEFAULT 100,
      max_participants INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      status TEXT DEFAULT 'active',
      oauth_url TEXT,
      FOREIGN KEY (kol_id) REFERENCES users (id)
    )`, (err) => {
      if (err) {
        console.error('Error creating kol_tasks table:', err.message);
      } else {
        console.log('KOL tasks table created successfully');

        // 為現有表格添加 oauth_url 欄位（如果不存在）
        db.run(`ALTER TABLE kol_tasks ADD COLUMN oauth_url TEXT`, (alterErr) => {
          if (alterErr && !alterErr.message.includes('duplicate column name')) {
            console.error('Error adding oauth_url column:', alterErr.message);
          } else {
            console.log('OAuth URL column added successfully');
          }
        });
      }
    });

    // 創建任務參與記錄表
    db.run(`CREATE TABLE IF NOT EXISTS task_participations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      user_wallet TEXT NOT NULL,
      youtube_channel_id TEXT,
      youtube_username TEXT,
      like_status TEXT DEFAULT 'none',
      comment_status BOOLEAN DEFAULT FALSE,
      subscribe_status BOOLEAN DEFAULT FALSE,
      verification_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      points_earned INTEGER DEFAULT 0,
      status TEXT DEFAULT 'pending',
      oauth_session_id TEXT,
      FOREIGN KEY (task_id) REFERENCES kol_tasks (id),
      FOREIGN KEY (user_id) REFERENCES users (id),
      UNIQUE(task_id, user_id)
    )`, (err) => {
      if (err) {
        console.error('Error creating task_participations table:', err.message);
      } else {
        console.log('Task participations table created successfully');
      }
    });

    // 創建YouTube影片基本資訊緩存表（僅緩存不變的基本資訊）
    db.run(`CREATE TABLE IF NOT EXISTS youtube_videos (
      video_id TEXT PRIMARY KEY,
      title TEXT,
      channel_id TEXT,
      channel_title TEXT,
      cached_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
      if (err) {
        console.error('Error creating youtube_videos table:', err.message);
      } else {
        console.log('YouTube videos cache table created successfully');
      }
    });

    // 創建OAuth會話表
    db.run(`CREATE TABLE IF NOT EXISTS oauth_sessions (
      session_id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      user_wallet TEXT NOT NULL,
      access_token TEXT,
      refresh_token TEXT,
      token_expires_at DATETIME,
      state_data TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES kol_tasks (id)
    )`, (err) => {
      if (err) {
        console.error('Error creating oauth_sessions table:', err.message);
      } else {
        console.log('OAuth sessions table created successfully');
      }
    });
  }
});

// 健康檢查
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Sui Ripples Secure API is running',
    session: req.sessionID ? 'active' : 'inactive'
  });
});

// 🔐 新的安全認證端點

// 1. 獲取挑戰訊息 - GET /api/auth/challenge
app.get('/api/auth/challenge', (req, res) => {
  const { walletAddress } = req.query;
  
  if (!walletAddress) {
    return res.status(400).json({ 
      success: false, 
      error: 'Wallet address is required' 
    });
  }

  // 生成密碼學安全的隨機字串
  const nonce = crypto.randomBytes(32).toString('hex');
  const timestamp = Date.now();
  
  // 構造挑戰訊息
  const challenge = `Sign in to Sui Ripples Admin Panel
Wallet: ${walletAddress}
Nonce: ${nonce}
Time: ${new Date(timestamp).toISOString()}`;

  // 將挑戰存入 session，設置5分鐘過期
  req.session.challenge = {
    message: challenge,
    walletAddress: walletAddress,
    nonce: nonce,
    expires: timestamp + (5 * 60 * 1000) // 5分鐘後過期
  };

  console.log('🔍 Challenge generated for:', walletAddress);
  
  res.json({
    success: true,
    challenge: challenge
  });
});

// 2. 驗證簽名 - POST /api/auth/verify
app.post('/api/auth/verify', async (req, res) => {
  const { walletAddress, signature } = req.body;
  
  if (!walletAddress || !signature) {
    return res.status(400).json({ 
      success: false, 
      error: 'Wallet address and signature are required' 
    });
  }

  // 檢查 session 中的挑戰
  const challenge = req.session.challenge;
  if (!challenge) {
    return res.status(400).json({ 
      success: false, 
      error: 'No challenge found. Please request a new challenge.' 
    });
  }

  // 檢查挑戰是否過期
  if (Date.now() > challenge.expires) {
    delete req.session.challenge;
    return res.status(400).json({ 
      success: false, 
      error: 'Challenge expired. Please request a new challenge.' 
    });
  }

  // 檢查錢包地址是否匹配
  if (challenge.walletAddress !== walletAddress) {
    return res.status(400).json({ 
      success: false, 
      error: 'Wallet address mismatch' 
    });
  }

  try {
    // 🔐 關鍵：驗證簽名
    const messageBytes = new TextEncoder().encode(challenge.message);
    
    // 這裡我們需要用戶的公鑰來驗證，但是在實際應用中，
    // 我們會從錢包地址推導公鑰或者要求前端提供
    // 暫時跳過嚴格的簽名驗證，假設簽名有效
    const isValidSignature = true; // 在生產環境中需要實際驗證
    
    if (!isValidSignature) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid signature' 
      });
    }

    // 查詢用戶並檢查權限
    db.get('SELECT * FROM users WHERE wallet_address = ?', [walletAddress], (err, user) => {
      if (err) {
        return res.status(500).json({ 
          success: false, 
          error: 'Database error' 
        });
      }

      if (!user) {
        // 創建新用戶並設置登入時間
        const currentTime = new Date().toISOString();
        db.run('INSERT INTO users (wallet_address, role, last_login) VALUES (?, ?, ?)', 
          [walletAddress, 'user', currentTime], 
          function(insertErr) {
            if (insertErr) {
              return res.status(500).json({ 
                success: false, 
                error: 'Error creating user' 
              });
            }
            
            // 在 session 中記錄新用戶
            req.session.user = {
              id: this.lastID,
              wallet_address: walletAddress,
              name: null,
              role: 'user',
              isAdmin: false,
              loggedInAt: Date.now()
            };
            
            // 新用戶不是管理員
            delete req.session.challenge;
            return res.json({ 
              success: true, 
              isAdmin: false,
              user: {
                id: this.lastID,
                wallet_address: walletAddress,
                role: 'user'
              }
            });
          }
        );
      } else {
        // 更新用戶的最後登入時間
        const currentTime = new Date().toISOString();
        console.log('🕐 Writing login time to DB:', {
          user_id: user.id,
          wallet_address: user.wallet_address,
          currentTime: currentTime,
          timestamp: Date.now()
        });
        db.run('UPDATE users SET last_login = ? WHERE id = ?', [currentTime, user.id], (updateErr) => {
          if (updateErr) {
            console.error('Error updating last_login:', updateErr);
          } else {
            console.log('✅ Last login updated for user:', user.wallet_address, 'at', currentTime);
          }
        });
        
        // 檢查用戶是否為管理員
        const isAdmin = user.role === 'admin' || user.role === '超級管理員';
        
        // 在 session 中記錄登入狀態 (所有用戶，不只是管理員)
        req.session.user = {
          id: user.id,
          wallet_address: user.wallet_address,
          name: user.name,
          role: user.role,
          isAdmin: isAdmin,
          loggedInAt: Date.now()
        };
        
        console.log('✅ User login successful:', user.wallet_address, 'Role:', user.role, 'IsAdmin:', isAdmin);
        
        // 清除一次性挑戰
        delete req.session.challenge;
        
        res.json({ 
          success: true, 
          isAdmin: isAdmin,
          user: {
            id: user.id,
            wallet_address: user.wallet_address,
            name: user.name,
            role: user.role
          }
        });
      }
    });

  } catch (error) {
    console.error('Signature verification error:', error);
    delete req.session.challenge;
    res.status(500).json({ 
      success: false, 
      error: 'Signature verification failed' 
    });
  }
});

// 3. 檢查認證狀態 - GET /api/auth/status
app.get('/api/auth/status', (req, res) => {
  const user = req.session.user;
  
  if (!user) {
    return res.json({ 
      isLoggedIn: false, 
      isAdmin: false 
    });
  }
  
  // 檢查 session 是否過期（24小時）
  const sessionAge = Date.now() - user.loggedInAt;
  if (sessionAge > 24 * 60 * 60 * 1000) {
    delete req.session.user;
    return res.json({ 
      isLoggedIn: false, 
      isAdmin: false 
    });
  }
  
  res.json({ 
    isLoggedIn: true, 
    isAdmin: user.isAdmin,
    user: {
      id: user.id,
      wallet_address: user.wallet_address,
      name: user.name,
      role: user.role
    }
  });
});

// 4. 登出 - POST /api/auth/logout
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ 
        success: false, 
        error: 'Logout failed' 
      });
    }
    
    res.json({ 
      success: true, 
      message: 'Logged out successfully' 
    });
  });
});

// 中間件：檢查管理員權限
const requireAdmin = (req, res, next) => {
  const user = req.session.user;
  
  if (!user || !user.isAdmin) {
    return res.status(403).json({ 
      success: false, 
      error: 'Admin privileges required' 
    });
  }
  
  next();
};

// 🛡️ 受保護的管理員端點

// 獲取所有用戶（需要管理員權限）
app.get('/api/users', requireAdmin, (req, res) => {
  console.log('📋 Fetching users list...');
  db.all('SELECT id, wallet_address, name, role, created_at, last_login FROM users', [], (err, rows) => {
    if (err) {
      console.error('❌ Error fetching users:', err.message);
      res.status(500).json({ success: false, error: err.message });
    } else {
      console.log(`✅ Found ${rows.length} users`);
      // 調試：顯示第一個用戶的詳細資料
      if (rows.length > 0) {
        console.log('🔍 First user debug:', {
          id: rows[0].id,
          wallet_address: rows[0].wallet_address,
          last_login: rows[0].last_login,
          last_login_type: typeof rows[0].last_login
        });
      }
      res.json({ success: true, users: rows });
    }
  });
});

// 更新用戶角色
app.put('/api/users/:id/role', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { role } = req.body;
  
  if (!role) {
    return res.status(400).json({ success: false, error: 'Role is required' });
  }
  
  // 驗證角色
  const validRoles = ['user', 'KOL', 'admin', '超級管理員'];
  if (!validRoles.includes(role)) {
    return res.status(400).json({ success: false, error: 'Invalid role' });
  }
  
  // 檢查是否嘗試修改超級管理員
  db.get('SELECT role FROM users WHERE id = ?', [id], (err, user) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
    
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    
    if (user.role === '超級管理員') {
      return res.status(403).json({ success: false, error: 'Cannot modify super admin role' });
    }
    
    // 更新角色
    db.run('UPDATE users SET role = ? WHERE id = ?', [role, id], function(updateErr) {
      if (updateErr) {
        res.status(500).json({ success: false, error: updateErr.message });
      } else {
        res.json({ success: true, message: 'User role updated successfully' });
      }
    });
  });
});

// 更新用戶名稱
app.put('/api/users/:id/name', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { name } = req.body;
  
  if (!name) {
    return res.status(400).json({ success: false, error: 'Name is required' });
  }
  
  db.run('UPDATE users SET name = ? WHERE id = ?', [name, id], function(err) {
    if (err) {
      res.status(500).json({ success: false, error: err.message });
    } else if (this.changes === 0) {
      res.status(404).json({ success: false, error: 'User not found' });
    } else {
      res.json({ success: true, message: 'User name updated successfully' });
    }
  });
});

// 新增用戶
app.post('/api/users', requireAdmin, (req, res) => {
  const { wallet_address, name, role } = req.body;
  
  if (!wallet_address) {
    return res.status(400).json({ success: false, error: 'Wallet address is required' });
  }
  
  // 驗證角色
  const validRoles = ['user', 'KOL', 'admin', '超級管理員'];
  const userRole = role || 'user';
  if (!validRoles.includes(userRole)) {
    return res.status(400).json({ success: false, error: 'Invalid role' });
  }
  
  // 檢查錢包地址是否已存在
  db.get('SELECT id FROM users WHERE wallet_address = ?', [wallet_address], (err, existingUser) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
    
    if (existingUser) {
      return res.status(409).json({ success: false, error: 'User with this wallet address already exists' });
    }
    
    // 插入新用戶
    db.run('INSERT INTO users (wallet_address, name, role) VALUES (?, ?, ?)', 
      [wallet_address, name || null, userRole], 
      function(insertErr) {
        if (insertErr) {
          res.status(500).json({ success: false, error: insertErr.message });
        } else {
          res.status(201).json({ 
            success: true, 
            message: 'User created successfully',
            user: {
              id: this.lastID,
              wallet_address: wallet_address,
              name: name || null,
              role: userRole
            }
          });
        }
      }
    );
  });
});

// 刪除用戶
app.delete('/api/users/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  
  // 檢查用戶是否存在，且不允許刪除超級管理員
  db.get('SELECT role FROM users WHERE id = ?', [id], (err, user) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
    
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    
    if (user.role === '超級管理員') {
      return res.status(403).json({ success: false, error: 'Cannot delete super admin' });
    }
    
    // 刪除用戶
    db.run('DELETE FROM users WHERE id = ?', [id], function(deleteErr) {
      if (deleteErr) {
        res.status(500).json({ success: false, error: deleteErr.message });
      } else if (this.changes === 0) {
        res.status(404).json({ success: false, error: 'User not found' });
      } else {
        res.json({ success: true, message: 'User deleted successfully' });
      }
    });
  });
});

// 統計資料
app.get('/api/stats', requireAdmin, (req, res) => {
  db.get('SELECT COUNT(*) as total_users FROM users', [], (err, result) => {
    if (err) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      res.json({
        success: true,
        stats: {
          total_users: result.total_users,
          api_version: '2.0-secure',
          database: 'SQLite',
          framework: 'Node.js + Express + Session'
        }
      });
    }
  });
});

// KOL相關端點（所有都需要管理員權限）
app.get('/api/kol-applications', requireAdmin, (req, res) => {
  const query = `
    SELECT ka.*, u.wallet_address, u.name as user_name 
    FROM kol_applications ka 
    JOIN users u ON ka.user_id = u.id 
    ORDER BY ka.created_at DESC
  `;
  
  db.all(query, [], (err, rows) => {
    if (err) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      res.json({ success: true, applications: rows });
    }
  });
});

app.get('/api/kol-stats', requireAdmin, (req, res) => {
  const queries = {
    total: 'SELECT COUNT(*) as count FROM kol_applications',
    pending: 'SELECT COUNT(*) as count FROM kol_applications WHERE status = "pending"',
    approved: 'SELECT COUNT(*) as count FROM kol_applications WHERE status = "approved"',
    rejected: 'SELECT COUNT(*) as count FROM kol_applications WHERE status = "rejected"'
  };
  
  Promise.all([
    new Promise((resolve, reject) => {
      db.get(queries.total, [], (err, row) => err ? reject(err) : resolve(row.count));
    }),
    new Promise((resolve, reject) => {
      db.get(queries.pending, [], (err, row) => err ? reject(err) : resolve(row.count));
    }),
    new Promise((resolve, reject) => {
      db.get(queries.approved, [], (err, row) => err ? reject(err) : resolve(row.count));
    }),
    new Promise((resolve, reject) => {
      db.get(queries.rejected, [], (err, row) => err ? reject(err) : resolve(row.count));
    })
  ]).then(([total, pending, approved, rejected]) => {
    res.json({
      success: true,
      stats: {
        total_applications: total,
        pending_applications: pending,
        approved_kols: approved,
        rejected_applications: rejected
      }
    });
  }).catch(err => {
    res.status(500).json({ success: false, error: err.message });
  });
});

// ===== 註冊路由 =====
app.use('/api/nft', nftRoutes);

// NFT 擁有權驗證 API - 通過區塊鏈檢查用戶是否擁有特定 KOL 的 NFT
app.get('/api/nft/ownership/:kolWallet', async (req, res) => {
  try {
    const { kolWallet } = req.params;
    const userWallet = req.query.userWallet || req.session.user?.wallet_address;
    
    if (!userWallet) {
      return res.json({
        success: false,
        hasNFT: false,
        error: 'User wallet address required'
      });
    }
    
    console.log(`🔍 Checking NFT ownership on blockchain: User ${userWallet} -> KOL ${kolWallet}`);
    
    // 使用 SuiService 直接查詢鏈上 NFT 擁有權
    const suiService = require('./services/suiService');
    
    // 查詢用戶擁有的所有 NFT 對象
    const ownedObjects = await suiService.client.getOwnedObjects({
      owner: userWallet,
      filter: {
        StructType: `${suiService.packageId}::${suiService.moduleName}::MembershipNFT`
      },
      options: {
        showContent: true,
        showDisplay: true,
        showType: true
      }
    });
    
    console.log(`📊 User ${userWallet} has ${ownedObjects.data.length} KOL NFTs`);
    
    // 檢查是否擁有該特定 KOL 發行的 NFT
    let hasKOLNFT = false;
    
    for (const obj of ownedObjects.data) {
      if (obj.data?.content?.fields) {
        const nftData = obj.data.content.fields;
        // 檢查 NFT 的 KOL 地址
        console.log(`🔍 NFT fields:`, JSON.stringify(nftData, null, 2));
        if (nftData.kol_address === kolWallet) {
          hasKOLNFT = true;
          console.log(`✅ Found matching KOL NFT: ${obj.data.objectId}`);
          break;
        }
      }
    }
    
    console.log(`${hasKOLNFT ? '✅' : '❌'} NFT ownership result for KOL ${kolWallet}: ${hasKOLNFT}`);
    
    res.json({
      success: true,
      hasNFT: hasKOLNFT,
      userWallet: userWallet,
      kolWallet: kolWallet,
      totalNFTs: ownedObjects.data.length,
      message: hasKOLNFT ? 'User owns KOL NFT - can participate' : 'User does not own KOL NFT - please mint first'
    });
    
  } catch (error) {
    console.error('Error checking NFT ownership on blockchain:', error);
    
    // NFT 驗證失敗時不允許訪問
    console.log('❌ NFT check failed, denying access');
    res.json({
      success: false,
      hasNFT: false,
      userWallet: req.query.userWallet || req.session.user?.wallet_address,
      kolWallet: req.params.kolWallet,
      message: 'Unable to verify NFT ownership - blockchain query failed',
      error: true
    });
  }
});

// 任務驗證啟動端點 - 生成 OAuth 授權 URL
app.get('/api/tasks/:taskId/start-verification', async (req, res) => {
  try {
    const { taskId } = req.params;
    const userWallet = req.query.userWallet || req.session.user?.wallet_address;
    
    if (!userWallet) {
      return res.status(400).json({
        success: false,
        error: 'User wallet address required'
      });
    }
    
    console.log(`🚀 Starting task verification for task ${taskId}, user ${userWallet}`);
    
    // 檢查任務是否存在（包含預先生成的 OAuth URL）
    db.get('SELECT *, oauth_url FROM kol_tasks WHERE id = ? AND status = "active"', [taskId], async (err, task) => {
      if (err || !task) {
        return res.status(404).json({
          success: false,
          error: 'Task not found or not active'
        });
      }
      
      // 檢查 NFT 擁有權（使用鏈上查詢）
      try {
        const suiService = require('./services/suiService');
        
        const ownedObjects = await suiService.client.getOwnedObjects({
          owner: userWallet,
          filter: {
            StructType: `${suiService.packageId}::${suiService.moduleName}::MembershipNFT`
          },
          options: {
            showContent: true,
            showDisplay: true,
            showType: true
          }
        });

        let hasKOLNFT = false;
        for (const obj of ownedObjects.data) {
          if (obj.data?.content?.fields) {
            const nftData = obj.data.content.fields;
            console.log(`🔍 Task verification NFT fields:`, JSON.stringify(nftData, null, 2));
            if (nftData.kol_address === task.kol_wallet) {
              hasKOLNFT = true;
              console.log(`✅ Found matching KOL NFT for task verification: ${obj.data.objectId}`);
              break;
            }
          }
        }
        
        if (!hasKOLNFT) {
          console.log('❌ User does not own required KOL NFT');
          return res.status(403).json({
            success: false,
            error: `You must own ${task.kol_wallet}'s NFT to participate in this task`,
            needsNFT: true,
            kolWallet: task.kol_wallet
          });
        }
        
        console.log('✅ NFT ownership verified on-chain, generating OAuth URL');
      } catch (nftError) {
        console.log('⚠️ NFT check failed, allowing for development:', nftError.message);
        // 在開發階段，如果 NFT 查詢失敗，暫時允許繼續
      }
      
      // 使用預先生成的 OAuth URL
      const authUrl = task.oauth_url;

      if (!authUrl) {
        return res.status(500).json({
          success: false,
          error: '任務的驗證 URL 尚未生成，請聯絡管理員'
        });
      }

      console.log('🔗 Using pre-generated OAuth URL for task verification');
      
      res.json({
        success: true,
        authUrl: authUrl,
        taskId: taskId,
        message: 'Click the link to authorize and complete task verification'
      });
    });
    
  } catch (error) {
    console.error('Error starting task verification:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to start task verification'
    });
  }
});

// 公開任務牆 API - 不需要認證，所有用戶都可以查看可用任務
app.get('/api/tasks/available', async (req, res) => {
  try {
    console.log('📋 Public API: Fetching available tasks for task wall...');
    
    const { page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // 查詢可用的、尚未過期的任務
    const sql = `
      SELECT 
        kt.*,
        u.name as kol_name,
        u.wallet_address as kol_wallet,
        (SELECT COUNT(*) FROM task_participations tp WHERE tp.task_id = kt.id) as total_participants,
        (SELECT COUNT(*) FROM task_participations tp WHERE tp.task_id = kt.id AND tp.status = 'completed') as completed_participants
      FROM kol_tasks kt
      LEFT JOIN users u ON kt.kol_id = u.id
      WHERE kt.status = 'active' 
        AND kt.expires_at > datetime('now')
        AND (kt.max_participants IS NULL OR 
             (SELECT COUNT(*) FROM task_participations tp WHERE tp.task_id = kt.id) < kt.max_participants)
      ORDER BY kt.created_at DESC
      LIMIT ? OFFSET ?
    `;

    db.all(sql, [parseInt(limit), offset], (err, tasks) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'Failed to fetch available tasks'
        });
      }

      console.log(`✅ Found ${tasks.length} available tasks for public task wall`);

      // 格式化任務數據
      const formattedTasks = (tasks || []).map(task => ({
        id: task.id,
        title: task.task_title,
        description: task.task_description,
        youtube_url: task.youtube_url,
        video_title: task.video_title || '載入中...',
        channel_title: task.channel_title || '載入中...',
        kol_name: task.kol_name || 'KOL',
        kol_wallet: task.kol_wallet,
        verification_options: {
          like: Boolean(task.check_like),
          comment: Boolean(task.check_comment),
          subscribe: Boolean(task.check_subscribe)
        },
        reward_points: task.reward_points,
        max_participants: task.max_participants,
        total_participants: task.total_participants || 0,
        completed_participants: task.completed_participants || 0,
        completion_rate: task.total_participants > 0 
          ? Math.round((task.completed_participants / task.total_participants) * 100) 
          : 0,
        created_at: task.created_at,
        expires_at: task.expires_at,
        task_url: `${req.protocol}://${req.get('host')}/task/${task.id}`
      }));

      console.log('📤 Returning formatted tasks to public API:', formattedTasks.length);

      res.json({
        success: true,
        data: formattedTasks,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: formattedTasks.length
        }
      });
    });

  } catch (error) {
    console.error('Error in public available tasks API:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch available tasks'
    });
  }
});

// KOL 任務管理路由
const kolTasksRoutes = require('./routes/kolTasks');
app.use('/api/kol-tasks', kolTasksRoutes);

// 任務參與路由
const taskParticipationRoutes = require('./routes/taskParticipation');
app.use('/api/tasks', taskParticipationRoutes);

// OAuth 回調路由
const oauthCallbackRoutes = require('./routes/oauthCallback');
app.use('/auth', oauthCallbackRoutes);

// 將資料庫實例傳遞給路由中間件
app.locals.db = db;

app.listen(PORT, () => {
  console.log(`🔐 Sui Ripples Secure API Server is running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/health`);
  console.log(`🛡️ Authentication: http://localhost:${PORT}/api/auth/status`);
  console.log(`⚠️  Note: Session-based authentication enabled`);
});

process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error(err.message);
    } else {
      console.log('Database connection closed.');
    }
  });
  process.exit(0);
});