import express from 'express';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { dbManager } from '../config/database';

const router = express.Router();

router.post('/register', authenticate, async (req: AuthRequest, res) => {
  try {
    const { description, social_links } = req.body;
    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT * FROM kols WHERE user_id = ?',
      [req.user.id],
      (err, existingKol) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (existingKol) {
          return res.status(400).json({
            success: false,
            error: 'User is already registered as KOL'
          });
        }

        db.run(
          'INSERT INTO kols (user_id, description, social_links) VALUES (?, ?, ?)',
          [req.user.id, description, JSON.stringify(social_links)],
          function(insertErr) {
            if (insertErr) {
              return res.status(500).json({
                success: false,
                error: 'Error registering KOL'
              });
            }

            res.json({
              success: true,
              message: 'KOL registration submitted for approval',
              kol_id: this.lastID
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('KOL register error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.get('/profile', authenticate, authorize('kol'), async (req: AuthRequest, res) => {
  try {
    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT * FROM kols WHERE user_id = ?',
      [req.user.id],
      (err, kol) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!kol) {
          return res.status(404).json({
            success: false,
            error: 'KOL profile not found'
          });
        }

        res.json({
          success: true,
          kol: {
            ...(kol as any),
            // @ts-ignore
            social_links: JSON.parse(kol.social_links || '{}')
          }
        });
      }
    );
  } catch (error) {
    console.error('Get KOL profile error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.get('/collections', authenticate, authorize('kol'), async (req: AuthRequest, res) => {
  try {
    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT id FROM kols WHERE user_id = ?',
      [req.user.id],
      (err, kol: any) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!kol) {
          return res.status(404).json({
            success: false,
            error: 'KOL not found'
          });
        }

        db.all(
          'SELECT * FROM nft_collections WHERE kol_id = ? ORDER BY created_at DESC',
          [kol.id],
          (collectionsErr, collections) => {
            if (collectionsErr) {
              return res.status(500).json({
                success: false,
                error: 'Database error'
              });
            }

            res.json({
              success: true,
              collections
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Get KOL collections error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.post('/collections', authenticate, authorize('kol'), async (req: AuthRequest, res) => {
  try {
    const { name, description, image_url, total_supply } = req.body;
    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT id FROM kols WHERE user_id = ?',
      [req.user.id],
      (err, kol: any) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!kol) {
          return res.status(404).json({
            success: false,
            error: 'KOL not found'
          });
        }

        db.run(
          'INSERT INTO nft_collections (kol_id, name, description, image_url, total_supply) VALUES (?, ?, ?, ?, ?)',
          [kol.id, name, description, image_url, total_supply],
          function(insertErr) {
            if (insertErr) {
              return res.status(500).json({
                success: false,
                error: 'Error creating collection'
              });
            }

            res.json({
              success: true,
              message: 'NFT collection created successfully',
              collection_id: this.lastID
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Create collection error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.get('/tasks', authenticate, authorize('kol'), async (req: AuthRequest, res) => {
  try {
    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT id FROM kols WHERE user_id = ?',
      [req.user.id],
      (err, kol: any) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!kol) {
          return res.status(404).json({
            success: false,
            error: 'KOL not found'
          });
        }

        db.all(
          `SELECT t.*, nc.name as collection_name 
           FROM tasks t 
           LEFT JOIN nft_collections nc ON t.collection_id = nc.id 
           WHERE t.kol_id = ? 
           ORDER BY t.created_at DESC`,
          [kol.id],
          (tasksErr, tasks) => {
            if (tasksErr) {
              return res.status(500).json({
                success: false,
                error: 'Database error'
              });
            }

            res.json({
              success: true,
              tasks
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Get KOL tasks error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

router.post('/tasks', authenticate, authorize('kol'), async (req: AuthRequest, res) => {
  try {
    const {
      collection_id,
      title,
      description,
      task_url,
      reward_type,
      reward_amount,
      max_participants,
      start_date,
      end_date,
      oauth_provider,
      verification_criteria
    } = req.body;
    
    const db = dbManager.getDatabase();
    
    db.get(
      'SELECT id FROM kols WHERE user_id = ?',
      [req.user.id],
      (err, kol: any) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!kol) {
          return res.status(404).json({
            success: false,
            error: 'KOL not found'
          });
        }

        const verification_url = `${process.env.BASE_URL || 'http://localhost:3001'}/api/tasks/${Date.now()}/verify`;

        db.run(
          `INSERT INTO tasks 
           (kol_id, collection_id, title, description, task_url, verification_url, 
            reward_type, reward_amount, max_participants, start_date, end_date, 
            oauth_provider, verification_criteria) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            kol.id, collection_id, title, description, task_url, verification_url,
            reward_type, reward_amount, max_participants, start_date, end_date,
            oauth_provider, JSON.stringify(verification_criteria)
          ],
          function(insertErr) {
            if (insertErr) {
              return res.status(500).json({
                success: false,
                error: 'Error creating task'
              });
            }

            res.json({
              success: true,
              message: 'Task created successfully',
              task_id: this.lastID,
              verification_url
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

export default router;