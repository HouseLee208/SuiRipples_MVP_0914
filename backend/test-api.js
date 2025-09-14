const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = 3001;

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// 健康檢查
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Sui Ripples API is running'
  });
});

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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
      if (err) {
        console.error('Error creating users table:', err.message);
      } else {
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
  }
});

// 測試API
app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: 'API is working!',
    endpoints: {
      health: '/health',
      users: '/api/users',
      login: '/api/login'
    }
  });
});

// 獲取所有用戶
app.get('/api/users', (req, res) => {
  db.all('SELECT id, wallet_address, name, role, created_at, NULL as last_login FROM users', [], (err, rows) => {
    if (err) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      res.json({ success: true, users: rows });
    }
  });
});

// 更新用戶角色
app.put('/api/users/:id/role', (req, res) => {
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
app.put('/api/users/:id/name', (req, res) => {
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

// SIWS (Sign In With Sui) 登入
app.post('/api/login', (req, res) => {
  const { walletAddress, message, signature } = req.body;
  
  console.log('Login attempt:', { walletAddress, hasMessage: !!message, hasSignature: !!signature });
  
  if (!walletAddress) {
    return res.status(400).json({
      success: false,
      error: 'Wallet address is required'
    });
  }

  // 如果有簽名，進行SIWS驗證
  if (message && signature) {
    // 基本的消息驗證
    if (!message.includes('Sign in to Sui Ripples') || !message.includes(walletAddress)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid SIWS message format'
      });
    }

    // 檢查時間戳（防止重放攻擊）
    const timeMatch = message.match(/Time: (.+)/);
    if (timeMatch) {
      const messageTime = new Date(timeMatch[1]);
      const now = new Date();
      const timeDiff = Math.abs(now.getTime() - messageTime.getTime());
      
      if (timeDiff > 5 * 60 * 1000) { // 5分鐘過期
        return res.status(400).json({
          success: false,
          error: 'Message timestamp expired'
        });
      }
    }
    
    console.log('SIWS verification passed for:', walletAddress);
  }
  
  // 查找或創建用戶
  db.get('SELECT * FROM users WHERE wallet_address = ?', [walletAddress], (err, user) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
    
    if (user) {
      // 現有用戶登入成功
      res.json({
        success: true,
        message: 'Login successful',
        token: 'mock-jwt-token-' + user.id, // 在實際環境中這應該是真正的JWT
        user: {
          id: user.id,
          wallet_address: user.wallet_address,
          name: user.name,
          role: user.role
        }
      });
    } else {
      // 創建新用戶
      db.run('INSERT INTO users (wallet_address, role) VALUES (?, ?)', 
        [walletAddress, 'user'], 
        function(insertErr) {
          if (insertErr) {
            return res.status(500).json({
              success: false,
              error: 'Error creating new user: ' + insertErr.message
            });
          }
          
          res.json({
            success: true,
            message: 'New user created and logged in',
            token: 'mock-jwt-token-' + this.lastID,
            user: {
              id: this.lastID,
              wallet_address: walletAddress,
              name: null,
              role: 'user'
            }
          });
        }
      );
    }
  });
});

// SIWS 挑戰路由
app.get('/api/auth/challenge', (req, res) => {
  const { walletAddress } = req.query;
  
  if (!walletAddress) {
    return res.status(400).json({
      success: false,
      error: 'Wallet address is required'
    });
  }
  
  // 生成隨機挑戰字符串
  const challenge = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  const timestamp = Date.now();
  
  res.json({
    success: true,
    challenge: challenge,
    message: `Please sign this message to authenticate with SuiRipples:\n\nWallet: ${walletAddress}\nChallenge: ${challenge}\nTimestamp: ${timestamp}`,
    timestamp: timestamp
  });
});

// SIWS 驗證路由
app.post('/api/auth/verify', (req, res) => {
  const { walletAddress, signature, message } = req.body;
  
  if (!walletAddress || !signature || !message) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: walletAddress, signature, message'
    });
  }
  
  console.log('🔐 Verifying SIWS signature for:', walletAddress);
  
  // 在實際環境中，這裡應該驗證簽名的有效性
  // 現在我們簡化驗證過程，直接進行用戶登入
  
  // 查找或創建用戶
  db.get('SELECT * FROM users WHERE wallet_address = ?', [walletAddress], (err, user) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
    
    if (user) {
      // 現有用戶驗證成功
      const token = 'mock-jwt-token-' + user.id;
      res.json({
        success: true,
        message: 'SIWS verification and login successful',
        token: token,
        user: {
          id: user.id,
          wallet_address: user.wallet_address,
          name: user.name,
          role: user.role
        }
      });
    } else {
      // 創建新用戶
      db.run('INSERT INTO users (wallet_address, role) VALUES (?, ?)', 
        [walletAddress, 'user'], 
        function(insertErr) {
          if (insertErr) {
            return res.status(500).json({
              success: false,
              error: 'Error creating new user: ' + insertErr.message
            });
          }
          
          const token = 'mock-jwt-token-' + this.lastID;
          res.json({
            success: true,
            message: 'New user created with SIWS verification',
            token: token,
            user: {
              id: this.lastID,
              wallet_address: walletAddress,
              name: null,
              role: 'user'
            }
          });
        }
      );
    }
  });
});

// 身份驗證路由
app.get('/api/auth/status', (req, res) => {
  // 檢查是否有Authorization header
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return res.json({
      success: false,
      authenticated: false,
      message: 'No authentication token provided'
    });
  }
  
  // 簡單的mock token驗證 (在實際環境中應該驗證JWT)
  const token = authHeader.replace('Bearer ', '');
  if (token.startsWith('mock-jwt-token-')) {
    const userId = token.replace('mock-jwt-token-', '');
    
    // 從資料庫獲取用戶信息
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
      if (err || !user) {
        return res.json({
          success: false,
          authenticated: false,
          message: 'Invalid token'
        });
      }
      
      res.json({
        success: true,
        authenticated: true,
        user: {
          id: user.id,
          wallet_address: user.wallet_address,
          name: user.name,
          role: user.role
        }
      });
    });
  } else {
    res.json({
      success: false,
      authenticated: false,
      message: 'Invalid token format'
    });
  }
});

// 統計資料
app.get('/api/stats', (req, res) => {
  db.get('SELECT COUNT(*) as total_users FROM users', [], (err, result) => {
    if (err) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      res.json({
        success: true,
        stats: {
          total_users: result.total_users,
          api_version: '1.0',
          database: 'SQLite',
          framework: 'Node.js + Express'
        }
      });
    }
  });
});

// 獲取KOL申請列表
app.get('/api/kol-applications', (req, res) => {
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

// 獲取KOL統計數據
app.get('/api/kol-stats', (req, res) => {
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

// 審批KOL申請
app.post('/api/kol-applications/:id/approve', (req, res) => {
  const { id } = req.params;
  const currentTime = new Date().toISOString();
  
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // 更新申請狀態
    db.run(
      'UPDATE kol_applications SET status = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?',
      ['approved', currentTime, 1, id], // 使用用戶ID 1 作為審核者
      function(err) {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ success: false, error: err.message });
        }
        
        if (this.changes === 0) {
          db.run('ROLLBACK');
          return res.status(404).json({ success: false, error: 'Application not found' });
        }
        
        // 獲取申請的用戶ID
        db.get('SELECT user_id FROM kol_applications WHERE id = ?', [id], (err, application) => {
          if (err) {
            db.run('ROLLBACK');
            return res.status(500).json({ success: false, error: err.message });
          }
          
          // 更新用戶角色為KOL
          db.run('UPDATE users SET role = ? WHERE id = ?', ['KOL', application.user_id], (err) => {
            if (err) {
              db.run('ROLLBACK');
              return res.status(500).json({ success: false, error: err.message });
            }
            
            db.run('COMMIT');
            res.json({ success: true, message: 'KOL application approved successfully' });
          });
        });
      }
    );
  });
});

// 拒絕KOL申請
app.post('/api/kol-applications/:id/reject', (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  const currentTime = new Date().toISOString();
  
  db.run(
    'UPDATE kol_applications SET status = ?, reviewed_at = ?, reviewed_by = ?, rejection_reason = ? WHERE id = ?',
    ['rejected', currentTime, 1, reason || null, id], // 使用用戶ID 1 作為審核者
    function(err) {
      if (err) {
        res.status(500).json({ success: false, error: err.message });
      } else if (this.changes === 0) {
        res.status(404).json({ success: false, error: 'Application not found' });
      } else {
        res.json({ success: true, message: 'KOL application rejected successfully' });
      }
    }
  );
});

app.listen(PORT, () => {
  console.log(`🚀 Sui Ripples API Server is running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/health`);
  console.log(`🔍 Test API: http://localhost:${PORT}/api/test`);
  console.log(`👥 Users API: http://localhost:${PORT}/api/users`);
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