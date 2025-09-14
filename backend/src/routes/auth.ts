import express from 'express';
import jwt from 'jsonwebtoken';
import { dbManager } from '../config/database';

const router = express.Router();

// Challenge endpoint for SIWS - 生成簽名挑戰
router.get('/challenge', async (req, res) => {
  try {
    const { walletAddress } = req.query;
    
    if (!walletAddress) {
      return res.status(400).json({
        success: false,
        error: 'Wallet address is required'
      });
    }

    // 生成挑戰訊息
    const timestamp = Date.now();
    const challenge = `Sign this message to authenticate with Sui Ripples: ${timestamp}`;
    
    res.json({
      success: true,
      challenge,
      walletAddress
    });
  } catch (error) {
    console.error('Challenge error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// Status endpoint - 檢查認證狀態
router.get('/status', async (req, res) => {
  try {
    // 這是session-based認證，暫時返回未認證狀態
    // 在實際應用中，這裡會檢查session或JWT token
    res.json({
      success: true,
      isAuthenticated: false,
      user: null
    });
  } catch (error) {
    console.error('Status error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// Logout endpoint - 處理登出
router.post('/logout', async (req, res) => {
  try {
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { walletAddress, message, signature } = req.body;

    if (!walletAddress || !message || !signature) {
      return res.status(400).json({
        success: false,
        error: 'Wallet address, message, and signature are required'
      });
    }

    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT * FROM users WHERE wallet_address = ? AND is_active = true',
      [walletAddress],
      (err, user: any) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!user) {
          db.run(
            'INSERT INTO users (wallet_address, role) VALUES (?, ?)',
            [walletAddress, 'user'],
            function(insertErr) {
              if (insertErr) {
                return res.status(500).json({
                  success: false,
                  error: 'Error creating user'
                });
              }

              const newUser = {
                id: this.lastID,
                wallet_address: walletAddress,
                role: 'user'
              };

              const jwtPayload = { id: newUser.id, wallet_address: newUser.wallet_address, role: newUser.role };
              const jwtOptions: any = { expiresIn: process.env.JWT_EXPIRES_IN || '24h' };
              // @ts-ignore
              const token = jwt.sign(jwtPayload, process.env.JWT_SECRET as string, jwtOptions);

              res.json({
                success: true,
                token,
                user: {
                  id: newUser.id,
                  wallet_address: newUser.wallet_address,
                  role: newUser.role
                }
              });
            }
          );
        } else {
          const jwtPayload = { id: user.id, wallet_address: user.wallet_address, role: user.role };
          const jwtOptions: any = { expiresIn: process.env.JWT_EXPIRES_IN || '24h' };
          // @ts-ignore
          const token = jwt.sign(jwtPayload, process.env.JWT_SECRET as string, jwtOptions);

          res.json({
            success: true,
            token,
            user: {
              id: user.id,
              wallet_address: user.wallet_address,
              name: user.name,
              role: user.role
            }
          });
        }
      }
    );
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.post('/verify', async (req, res) => {
  try {
    const { walletAddress, signature } = req.body;

    if (!walletAddress || !signature) {
      return res.status(400).json({
        success: false,
        error: 'Wallet address and signature are required'
      });
    }

    // 在實際應用中，這裡應該驗證簽名的有效性
    // 目前為了測試KOL註冊功能，我們簡化處理
    
    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT * FROM users WHERE wallet_address = ? AND is_active = true',
      [walletAddress],
      (err, user: any) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!user) {
          // 如果用戶不存在，創建新用戶
          db.run(
            'INSERT INTO users (wallet_address, role) VALUES (?, ?)',
            [walletAddress, 'user'],
            function(insertErr) {
              if (insertErr) {
                return res.status(500).json({
                  success: false,
                  error: 'Error creating user'
                });
              }

              const newUser = {
                id: this.lastID,
                wallet_address: walletAddress,
                role: 'user'
              };

              res.json({
                success: true,
                user: {
                  id: newUser.id,
                  wallet_address: newUser.wallet_address,
                  role: newUser.role
                },
                isAdmin: newUser.role === 'admin'
              });
            }
          );
        } else {
          // 用戶已存在，返回用戶資訊
          res.json({
            success: true,
            user: {
              id: user.id,
              wallet_address: user.wallet_address,
              name: user.name,
              role: user.role
            },
            isAdmin: user.role === 'admin'
          });
        }
      }
    );
  } catch (error) {
    console.error('Verify error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

export default router;