import express from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { dbManager } from '../config/database';

const router = express.Router();

router.get('/profile', authenticate, async (req: AuthRequest, res) => {
  try {
    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT id, wallet_address, name, email, role, created_at FROM users WHERE id = ?',
      [req.user.id],
      (err, user) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!user) {
          return res.status(404).json({
            success: false,
            error: 'User not found'
          });
        }

        res.json({
          success: true,
          user
        });
      }
    );
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.put('/profile', authenticate, async (req: AuthRequest, res) => {
  try {
    const { name, email } = req.body;
    const db = dbManager.getDatabase();
    
    db.run(
      'UPDATE users SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [name, email, req.user.id],
      function(err) {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        res.json({
          success: true,
          message: 'Profile updated successfully'
        });
      }
    );
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.get('/nfts', authenticate, async (req: AuthRequest, res) => {
  try {
    const db = dbManager.getDatabase();
    
    db.all(
      `SELECT un.*, nc.name as collection_name, nc.description as collection_description 
       FROM user_nfts un 
       JOIN nft_collections nc ON un.collection_id = nc.id 
       WHERE un.user_id = ? AND un.is_active = true`,
      [req.user.id],
      (err, nfts) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        res.json({
          success: true,
          nfts
        });
      }
    );
  } catch (error) {
    console.error('Get user NFTs error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

export default router;