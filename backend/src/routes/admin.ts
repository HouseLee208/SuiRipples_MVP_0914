import express from 'express';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { dbManager } from '../config/database';

const router = express.Router();

router.get('/users', authenticate, authorize('超級管理員', 'admin'), async (req: AuthRequest, res) => {
  try {
    const { page = 1, limit = 10, role } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    
    const db = dbManager.getDatabase();
    let whereClause = 'WHERE 1=1';
    let params: any[] = [];
    
    if (role && role !== 'all') {
      whereClause += ' AND role = ?';
      params.push(role);
    }
    
    params.push(Number(limit), offset);
    
    db.all(
      `SELECT id, wallet_address, name, email, role, is_active, created_at 
       FROM users ${whereClause} 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      params,
      (err, users) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        db.get(
          `SELECT COUNT(*) as total FROM users ${whereClause.replace('LIMIT ? OFFSET ?', '')}`,
          params.slice(0, -2),
          (countErr, countResult: any) => {
            if (countErr) {
              return res.status(500).json({
                success: false,
                error: 'Database error'
              });
            }

            res.json({
              success: true,
              users,
              pagination: {
                current_page: Number(page),
                per_page: Number(limit),
                total: countResult.total,
                total_pages: Math.ceil(countResult.total / Number(limit))
              }
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.put('/users/:id/role', authenticate, authorize('超級管理員'), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    
    const validRoles = ['user', 'admin', 'kol'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid role'
      });
    }

    const db = dbManager.getDatabase();
    
    db.run(
      'UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND role != ?',
      [role, id, '超級管理員'],
      function(err) {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (this.changes === 0) {
          return res.status(404).json({
            success: false,
            error: 'User not found or cannot modify super admin'
          });
        }

        res.json({
          success: true,
          message: 'User role updated successfully'
        });
      }
    );
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.put('/users/:id/status', authenticate, authorize('超級管理員'), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;
    
    const db = dbManager.getDatabase();
    
    db.run(
      'UPDATE users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND role != ?',
      [is_active, id, '超級管理員'],
      function(err) {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (this.changes === 0) {
          return res.status(404).json({
            success: false,
            error: 'User not found or cannot modify super admin'
          });
        }

        res.json({
          success: true,
          message: 'User status updated successfully'
        });
      }
    );
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.get('/kols', authenticate, authorize('超級管理員', 'admin'), async (req: AuthRequest, res) => {
  try {
    const db = dbManager.getDatabase();
    
    db.all(
      `SELECT k.*, u.name, u.wallet_address, u.is_active
       FROM kols k
       JOIN users u ON k.user_id = u.id
       ORDER BY k.created_at DESC`,
      [],
      (err, kols) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        res.json({
          success: true,
          kols
        });
      }
    );
  } catch (error) {
    console.error('Get KOLs error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.get('/contracts', authenticate, authorize('超級管理員', 'admin'), async (req: AuthRequest, res) => {
  try {
    const db = dbManager.getDatabase();
    
    db.all(
      'SELECT * FROM contracts ORDER BY deployed_at DESC',
      [],
      (err, contracts) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        res.json({
          success: true,
          contracts
        });
      }
    );
  } catch (error) {
    console.error('Get contracts error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.get('/stats', authenticate, authorize('超級管理員', 'admin'), async (req: AuthRequest, res) => {
  try {
    const db = dbManager.getDatabase();
    
    const queries = [
      'SELECT COUNT(*) as total_users FROM users',
      'SELECT COUNT(*) as total_kols FROM kols',
      'SELECT COUNT(*) as total_collections FROM nft_collections',
      'SELECT COUNT(*) as total_tasks FROM tasks',
      'SELECT COUNT(*) as total_nfts FROM user_nfts'
    ];

    const results: any = {};
    let completed = 0;

    queries.forEach((query, index) => {
      db.get(query, [], (err, result: any) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        const keys = ['total_users', 'total_kols', 'total_collections', 'total_tasks', 'total_nfts'];
        Object.assign(results, result);
        
        completed++;
        if (completed === queries.length) {
          res.json({
            success: true,
            stats: results
          });
        }
      });
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

export default router;