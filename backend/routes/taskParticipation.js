const express = require('express');
const router = express.Router();
const youtubeTaskService = require('../services/youtubeTaskService');

// 中間件：檢查是否已認證
const requireAuth = (req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }
  next();
};

// ===== 任務參與相關 API =====

/**
 * 獲取用戶可參與的任務清單（任務牆）
 * GET /api/tasks/available
 */
router.get('/available', requireAuth, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    const userWallet = req.session.user.wallet_address;

    // 檢查用戶擁有的 NFT Collections
    const sql = `
      SELECT DISTINCT kt.*, yv.title as video_title, yv.channel_title,
             COUNT(tp_total.id) as total_participants,
             COUNT(tp_completed.id) as completed_participants
      FROM kol_tasks kt
      LEFT JOIN youtube_videos yv ON kt.video_id = yv.video_id
      LEFT JOIN task_participations tp_total ON kt.id = tp_total.task_id
      LEFT JOIN task_participations tp_completed ON kt.id = tp_completed.task_id AND tp_completed.status = 'completed'
      WHERE kt.status = 'active' 
        AND (kt.expires_at IS NULL OR kt.expires_at > datetime('now'))
        AND kt.id NOT IN (
          SELECT task_id FROM task_participations 
          WHERE user_wallet = ? AND status != 'failed'
        )
      GROUP BY kt.id
      ORDER BY kt.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const tasks = await new Promise((resolve, reject) => {
      db.all(sql, [userWallet, parseInt(limit), offset], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });

    // 格式化任務數據
    const formattedTasks = tasks.map(task => ({
      id: task.id,
      title: task.task_title,
      description: task.task_description,
      kol_wallet: task.kol_wallet,
      youtube_url: task.youtube_url,
      video_title: task.video_title,
      channel_title: task.channel_title,
      verification_options: {
        like: Boolean(task.check_like),
        comment: Boolean(task.check_comment),
        subscribe: Boolean(task.check_subscribe)
      },
      reward_points: task.reward_points,
      max_participants: task.max_participants,
      total_participants: task.total_participants || 0,
      completed_participants: task.completed_participants || 0,
      participation_rate: task.max_participants 
        ? Math.round((task.total_participants / task.max_participants) * 100)
        : null,
      expires_at: task.expires_at,
      task_url: `${req.protocol}://${req.get('host')}/task/${task.id}`
    }));

    res.json({
      success: true,
      data: formattedTasks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: formattedTasks.length
      }
    });

  } catch (error) {
    console.error('Error fetching available tasks:', error);
    res.status(500).json({
      success: false,
      error: '獲取可用任務失敗'
    });
  }
});

/**
 * 獲取特定任務的詳細資訊（用於任務頁面顯示）
 * GET /api/tasks/:taskId
 */
router.get('/:taskId', async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { taskId } = req.params;

    const task = await new Promise((resolve, reject) => {
      const sql = `
        SELECT kt.*, yv.title as video_title, yv.channel_title,
               COUNT(tp.id) as total_participants,
               COUNT(CASE WHEN tp.status = 'completed' THEN 1 END) as completed_participants
        FROM kol_tasks kt
        LEFT JOIN youtube_videos yv ON kt.video_id = yv.video_id
        LEFT JOIN task_participations tp ON kt.id = tp.task_id
        WHERE kt.id = ?
        GROUP BY kt.id
      `;
      
      db.get(sql, [taskId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        error: '找不到該任務'
      });
    }

    if (task.status !== 'active') {
      return res.status(410).json({
        success: false,
        error: '該任務已停用'
      });
    }

    if (task.expires_at && new Date(task.expires_at) < new Date()) {
      return res.status(410).json({
        success: false,
        error: '該任務已過期'
      });
    }

    // 檢查用戶是否已參與
    let userParticipation = null;
    if (req.session.user) {
      userParticipation = await new Promise((resolve, reject) => {
        db.get(
          'SELECT * FROM task_participations WHERE task_id = ? AND user_wallet = ?',
          [taskId, req.session.user.wallet_address],
          (err, row) => {
            if (err) reject(err);
            else resolve(row);
          }
        );
      });
    }

    res.json({
      success: true,
      data: {
        task: {
          id: task.id,
          title: task.task_title,
          description: task.task_description,
          kol_wallet: task.kol_wallet,
          youtube_url: task.youtube_url,
          video_title: task.video_title,
          channel_title: task.channel_title,
          verification_options: {
            like: Boolean(task.check_like),
            comment: Boolean(task.check_comment),
            subscribe: Boolean(task.check_subscribe)
          },
          reward_points: task.reward_points,
          max_participants: task.max_participants,
          total_participants: task.total_participants || 0,
          completed_participants: task.completed_participants || 0,
          expires_at: task.expires_at
        },
        user_participation: userParticipation ? {
          status: userParticipation.status,
          verification_results: {
            like: userParticipation.like_status === 'like',
            comment: Boolean(userParticipation.comment_status),
            subscribe: Boolean(userParticipation.subscribe_status)
          },
          points_earned: userParticipation.points_earned,
          verification_time: userParticipation.verification_time
        } : null
      }
    });

  } catch (error) {
    console.error('Error fetching task details:', error);
    res.status(500).json({
      success: false,
      error: '獲取任務詳情失敗'
    });
  }
});

/**
 * 開始 OAuth 驗證流程
 * POST /api/tasks/:taskId/start-verification
 */
router.post('/:taskId/start-verification', requireAuth, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { taskId } = req.params;
    const userWallet = req.session.user.wallet_address;

    // 驗證任務是否存在且可用
    const task = await new Promise((resolve, reject) => {
      db.get('SELECT *, oauth_url FROM kol_tasks WHERE id = ? AND status = "active"', [taskId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        error: '找不到該任務或任務已停用'
      });
    }

    if (task.expires_at && new Date(task.expires_at) < new Date()) {
      return res.status(410).json({
        success: false,
        error: '任務已過期'
      });
    }

    // 檢查是否已參與過
    const existingParticipation = await new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM task_participations WHERE task_id = ? AND user_wallet = ?',
        [taskId, userWallet],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });

    if (existingParticipation && existingParticipation.status !== 'failed') {
      return res.status(409).json({
        success: false,
        error: '您已經參與過此任務'
      });
    }

    // 檢查參與人數限制
    if (task.max_participants) {
      const currentParticipants = await new Promise((resolve, reject) => {
        db.get(
          'SELECT COUNT(*) as count FROM task_participations WHERE task_id = ?',
          [taskId],
          (err, row) => {
            if (err) reject(err);
            else resolve(row?.count || 0);
          }
        );
      });

      if (currentParticipants >= task.max_participants) {
        return res.status(423).json({
          success: false,
          error: '參與人數已滿'
        });
      }
    }

    // 使用預先生成的 OAuth URL，但添加用戶錢包地址到 state 參數
    let authUrl = task.oauth_url;

    if (!authUrl) {
      return res.status(500).json({
        success: false,
        error: '任務的驗證 URL 尚未生成，請聯絡管理員'
      });
    }

    // 修改 OAuth URL 的 state 參數，將用戶錢包地址包含進去
    try {
      const url = new URL(authUrl);
      const currentState = url.searchParams.get('state') || `task:${taskId}`;
      const newState = `${taskId}:${userWallet}`;
      url.searchParams.set('state', newState);
      authUrl = url.toString();

      console.log('🔗 Modified OAuth URL with user wallet:', userWallet.slice(0, 8) + '...');
    } catch (urlError) {
      console.error('Error modifying OAuth URL:', urlError);
      // 如果修改失敗，仍使用原 URL，但記錄錯誤
    }

    // 創建參與記錄（狀態為 pending）
    if (!existingParticipation) {
      await new Promise((resolve, reject) => {
        const sql = `INSERT INTO task_participations 
          (task_id, user_id, user_wallet, status) 
          VALUES (?, ?, ?, 'pending')`;
        
        db.run(sql, [taskId, req.session.user.id, userWallet], (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    } else {
      // 更新狀態為 pending
      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE task_participations SET status = "pending" WHERE task_id = ? AND user_wallet = ?',
          [taskId, userWallet],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    res.json({
      success: true,
      data: {
        auth_url: authUrl,
        message: '請完成 Google 授權以驗證您的 YouTube 互動'
      }
    });

  } catch (error) {
    console.error('Error starting verification:', error);
    res.status(500).json({
      success: false,
      error: '啟動驗證流程失敗'
    });
  }
});

/**
 * 保存 OAuth 驗證結果
 * POST /api/tasks/save-verification
 */
router.post('/save-verification', async (req, res) => {
  const db = req.app.locals.db;

  try {
    const {
      taskId,
      userWallet,
      kolWallet,
      points_earned,
      max_points,
      like_status,
      comment_status,
      subscribe_status,
      youtube_channel_id,
      youtube_username,
      verification_time
    } = req.body;

    console.log('💾 Saving OAuth verification result:', {
      taskId, userWallet, kolWallet, points_earned, max_points
    });

    // 驗證必要參數
    if (!taskId || !userWallet || !kolWallet) {
      return res.status(400).json({
        success: false,
        error: '缺少必要的驗證參數'
      });
    }

    // 檢查任務是否存在
    const task = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM kol_tasks WHERE id = ?', [taskId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        error: '找不到指定的任務'
      });
    }

    // 檢查參與記錄是否存在
    const existingParticipation = await new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM task_participations WHERE task_id = ? AND user_wallet = ?',
        [taskId, userWallet],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });

    if (!existingParticipation) {
      return res.status(404).json({
        success: false,
        error: '找不到參與記錄'
      });
    }

    // 更新參與記錄為 oauth_completed 狀態
    await new Promise((resolve, reject) => {
      const sql = `UPDATE task_participations SET
        youtube_channel_id = ?,
        youtube_username = ?,
        like_status = ?,
        comment_status = ?,
        subscribe_status = ?,
        points_earned = ?,
        status = 'oauth_completed',
        verification_time = datetime('now')
        WHERE task_id = ? AND user_wallet = ?`;

      db.run(sql, [
        youtube_channel_id,
        youtube_username,
        like_status,
        comment_status === 'true' ? 1 : 0,
        subscribe_status === 'true' ? 1 : 0,
        points_earned,
        taskId,
        userWallet
      ], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    console.log('✅ OAuth verification result saved successfully');

    res.json({
      success: true,
      message: 'OAuth 驗證結果已保存',
      data: {
        taskId,
        userWallet,
        points_earned,
        status: 'oauth_completed'
      }
    });

  } catch (error) {
    console.error('❌ Error saving OAuth verification result:', error);
    res.status(500).json({
      success: false,
      error: '保存驗證結果失敗: ' + error.message
    });
  }
});

/**
 * 檢查用戶對特定任務的 OAuth 完成狀態
 * GET /api/tasks/:taskId/oauth-status
 */
router.get('/:taskId/oauth-status', requireAuth, async (req, res) => {
  const db = req.app.locals.db;

  try {
    const { taskId } = req.params;
    const userWallet = req.session.user.wallet_address;

    // 檢查用戶對該任務的參與狀態
    const participation = await new Promise((resolve, reject) => {
      db.get(
        'SELECT status, points_earned, verification_time FROM task_participations WHERE task_id = ? AND user_wallet = ?',
        [taskId, userWallet],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });

    const hasCompletedOAuth = participation && participation.status === 'oauth_completed';

    res.json({
      success: true,
      data: {
        taskId,
        userWallet,
        hasCompletedOAuth,
        canMintToken: hasCompletedOAuth,
        participationStatus: participation ? participation.status : null,
        pointsEarned: participation ? participation.points_earned : 0,
        verificationTime: participation ? participation.verification_time : null
      }
    });

  } catch (error) {
    console.error('Error checking OAuth status:', error);
    res.status(500).json({
      success: false,
      error: '檢查 OAuth 狀態失敗'
    });
  }
});

/**
 * 獲取用戶已參與的任務
 * GET /api/tasks/my-participations
 */
router.get('/my-participations', requireAuth, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { page = 1, limit = 10, status } = req.query;
    const offset = (page - 1) * limit;
    const userWallet = req.session.user.wallet_address;

    let sql = `
      SELECT tp.*, kt.task_title, kt.youtube_url, kt.reward_points, 
             yv.title as video_title, yv.channel_title
      FROM task_participations tp
      JOIN kol_tasks kt ON tp.task_id = kt.id
      LEFT JOIN youtube_videos yv ON kt.video_id = yv.video_id
      WHERE tp.user_wallet = ?
    `;
    
    const params = [userWallet];
    
    if (status) {
      sql += ' AND tp.status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY tp.verification_time DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const participations = await new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });

    const formattedParticipations = participations.map(p => ({
      task_id: p.task_id,
      task_title: p.task_title,
      youtube_url: p.youtube_url,
      video_title: p.video_title,
      channel_title: p.channel_title,
      verification_results: {
        like: p.like_status === 'like',
        comment: Boolean(p.comment_status),
        subscribe: Boolean(p.subscribe_status)
      },
      points_earned: p.points_earned,
      max_points: p.reward_points,
      status: p.status,
      verification_time: p.verification_time
    }));

    res.json({
      success: true,
      data: formattedParticipations,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: formattedParticipations.length
      }
    });

  } catch (error) {
    console.error('Error fetching user participations:', error);
    res.status(500).json({
      success: false,
      error: '獲取參與記錄失敗'
    });
  }
});

module.exports = router;