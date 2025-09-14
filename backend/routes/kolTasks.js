const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const youtubeTaskService = require('../services/youtubeTaskService');

// 中間件：檢查是否已認證
const requireAuth = (req, res, next) => {
  console.log('🔍 KOL Auth Check - Session data:', {
    sessionExists: !!req.session,
    user: req.session?.user,
    sessionId: req.sessionID
  });
  
  if (!req.session.user) {
    console.log('❌ KOL Auth failed - No user in session');
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }
  next();
};

// 中間件：檢查KOL權限
const requireKOL = (req, res, next) => {
  console.log('🔍 KOL Full Session Debug:', {
    sessionExists: !!req.session,
    sessionKeys: req.session ? Object.keys(req.session) : [],
    sessionID: req.sessionID,
    user: req.session?.user,
    cookies: req.headers.cookie
  });
  
  if (!req.session.user) {
    console.log('❌ KOL Permission failed - No user in session');
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }
  
  const userRole = req.session.user.role;
  const isKOL = userRole === 'KOL' || userRole === '超級管理員';
  
  console.log('🔍 User role check:', { userRole, isKOL });
  
  if (!isKOL) {
    console.log('❌ KOL Permission failed - Insufficient permissions');
    return res.status(403).json({ success: false, error: 'KOL access required' });
  }
  
  console.log('✅ KOL Permission granted');
  next();
};

// ===== KOL 任務管理 API =====

/**
 * 創建新的活動任務
 * POST /api/kol-tasks/create
 */
router.post('/create', requireKOL, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { 
      task_title,
      task_description,
      youtube_url,
      collection_id,
      check_like = false,
      check_comment = false,
      check_subscribe = false,
      reward_points = 100,
      max_participants,
      expires_in_hours = 168 // 預設7天
    } = req.body;

    // 驗證必要欄位
    if (!task_title || !youtube_url) {
      return res.status(400).json({
        success: false,
        error: '任務標題和YouTube連結為必填項目'
      });
    }

    if (!check_like && !check_comment && !check_subscribe) {
      return res.status(400).json({
        success: false,
        error: '至少需要選擇一項驗證條件（按讚、留言、訂閱）'
      });
    }

    console.log('📺 Processing YouTube URL:', youtube_url);
    
    // 提取影片ID並獲取基本資訊
    const videoId = youtubeTaskService.extractVideoIdFromUrl(youtube_url);
    console.log('🔍 Extracted video ID:', videoId);
    
    const videoInfo = await youtubeTaskService.getVideoBasicInfo(videoId);
    console.log('✅ Got video info:', videoInfo.title);
    
    // 緩存影片基本資訊
    await youtubeTaskService.cacheVideoBasicInfo(videoInfo, db);

    const taskId = uuidv4();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + parseInt(expires_in_hours));

    // 為任務預先生成 OAuth URL
    await youtubeTaskService.initGoogleAPIs();
    const oauthUrl = await youtubeTaskService.generateOAuthUrl({
      taskId: taskId,
      userWallet: 'TASK_VERIFICATION', // 特殊標識符表示這是任務驗證用途
      state: `task:${taskId}`
    });

    console.log('🔗 Pre-generated OAuth URL for task:', taskId);

    // 插入新任務（包含預先生成的 OAuth URL）
    await new Promise((resolve, reject) => {
      const sql = `INSERT INTO kol_tasks
        (id, kol_id, kol_wallet, collection_id, task_title, task_description, youtube_url, video_id, channel_id,
         check_like, check_comment, check_subscribe, reward_points, max_participants, expires_at, oauth_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

      db.run(sql, [
        taskId,
        req.session.user.id,
        req.session.user.wallet_address,
        collection_id || null,
        task_title,
        task_description || '',
        youtube_url,
        videoId,
        videoInfo.channel_id,
        check_like,
        check_comment,
        check_subscribe,
        reward_points,
        max_participants || null,
        expiresAt.toISOString(),
        oauthUrl
      ], function(err) {
        if (err) reject(err);
        else resolve();
      });
    });

    // 生成任務參與連結
    const taskUrl = `${req.protocol}://${req.get('host')}/task/${taskId}`;
    
    console.log('🎉 KOL task created successfully!');
    console.log('📋 Task ID:', taskId);
    console.log('🔗 Task URL:', taskUrl);
    console.log('👤 Created by:', req.session.user.wallet_address);

    res.json({
      success: true,
      data: {
        task_id: taskId,
        task_url: taskUrl,
        oauth_url: oauthUrl,
        task_title,
        video_info: {
          title: videoInfo.title,
          channel_title: videoInfo.channel_title,
          thumbnail_url: videoInfo.thumbnail_url
        },
        expires_at: expiresAt.toISOString(),
        verification_options: {
          like: check_like,
          comment: check_comment,
          subscribe: check_subscribe
        },
        reward_points
      }
    });

  } catch (error) {
    console.error('Error creating KOL task:', error);
    res.status(500).json({
      success: false,
      error: '建立任務失敗：' + error.message
    });
  }
});

/**
 * 獲取 KOL 的所有任務
 * GET /api/kol-tasks/my-tasks
 */
router.get('/my-tasks', requireKOL, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { page = 1, limit = 10, status } = req.query;
    const offset = (page - 1) * limit;
    
    let sql = `
      SELECT kt.*, yv.title as video_title, yv.channel_title,
             COUNT(tp.id) as total_participants,
             COUNT(CASE WHEN tp.status = 'completed' THEN 1 END) as completed_participants
      FROM kol_tasks kt
      LEFT JOIN youtube_videos yv ON kt.video_id = yv.video_id
      LEFT JOIN task_participations tp ON kt.id = tp.task_id
      WHERE kt.kol_wallet = ?
    `;
    
    const params = [req.session.user.wallet_address];
    
    if (status) {
      sql += ' AND kt.status = ?';
      params.push(status);
    }
    
    sql += ' GROUP BY kt.id ORDER BY kt.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const tasks = await new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });

    // 格式化任務數據
    const formattedTasks = tasks.map(task => ({
      id: task.id,
      title: task.task_title,
      description: task.task_description,
      youtube_url: task.youtube_url,
      video_title: task.video_title,
      channel_title: task.channel_title,
      collection_id: task.collection_id,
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
      status: task.status,
      created_at: task.created_at,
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
    console.error('Error fetching KOL tasks:', error);
    res.status(500).json({
      success: false,
      error: '獲取任務清單失敗'
    });
  }
});

/**
 * 獲取特定任務的詳細資訊和統計
 * GET /api/kol-tasks/:taskId
 */
router.get('/:taskId', requireKOL, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { taskId } = req.params;

    // 獲取任務基本資訊
    const task = await new Promise((resolve, reject) => {
      const sql = `
        SELECT kt.*, yv.title as video_title, yv.channel_title
        FROM kol_tasks kt
        LEFT JOIN youtube_videos yv ON kt.video_id = yv.video_id
        WHERE kt.id = ? AND kt.kol_wallet = ?
      `;
      
      db.get(sql, [taskId, req.session.user.wallet_address], (err, row) => {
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

    // 獲取參與統計
    const stats = await new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          COUNT(*) as total_participants,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_participants,
          COUNT(CASE WHEN like_status = 'like' THEN 1 END) as likes_count,
          COUNT(CASE WHEN comment_status = 1 THEN 1 END) as comments_count,
          COUNT(CASE WHEN subscribe_status = 1 THEN 1 END) as subscribes_count,
          SUM(points_earned) as total_points_awarded
        FROM task_participations 
        WHERE task_id = ?
      `;
      
      db.get(sql, [taskId], (err, row) => {
        if (err) reject(err);
        else resolve(row || {});
      });
    });

    res.json({
      success: true,
      data: {
        task: {
          id: task.id,
          title: task.task_title,
          description: task.task_description,
          youtube_url: task.youtube_url,
          video_title: task.video_title,
          channel_title: task.channel_title,
          collection_id: task.collection_id,
          verification_options: {
            like: Boolean(task.check_like),
            comment: Boolean(task.check_comment),
            subscribe: Boolean(task.check_subscribe)
          },
          reward_points: task.reward_points,
          max_participants: task.max_participants,
          status: task.status,
          created_at: task.created_at,
          expires_at: task.expires_at,
          task_url: `${req.protocol}://${req.get('host')}/task/${task.id}`
        },
        stats: {
          total_participants: stats.total_participants || 0,
          completed_participants: stats.completed_participants || 0,
          completion_rate: stats.total_participants > 0 
            ? Math.round((stats.completed_participants / stats.total_participants) * 100) 
            : 0,
          likes_count: stats.likes_count || 0,
          comments_count: stats.comments_count || 0,
          subscribes_count: stats.subscribes_count || 0,
          total_points_awarded: stats.total_points_awarded || 0
        }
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
 * 獲取任務的參與者清單
 * GET /api/kol-tasks/:taskId/participants
 */
router.get('/:taskId/participants', requireKOL, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { taskId } = req.params;
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // 驗證任務所有權
    const task = await new Promise((resolve, reject) => {
      db.get('SELECT id FROM kol_tasks WHERE id = ? AND kol_wallet = ?', [taskId, req.session.user.wallet_address], (err, row) => {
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

    // 獲取參與者清單
    const participants = await new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          tp.user_wallet,
          tp.youtube_username,
          tp.like_status,
          tp.comment_status,
          tp.subscribe_status,
          tp.points_earned,
          tp.status,
          tp.verification_time,
          u.name as user_name
        FROM task_participations tp
        LEFT JOIN users u ON tp.user_id = u.id
        WHERE tp.task_id = ?
        ORDER BY tp.verification_time DESC
        LIMIT ? OFFSET ?
      `;
      
      db.all(sql, [taskId, parseInt(limit), offset], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });

    // 獲取總數
    const totalCount = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as count FROM task_participations WHERE task_id = ?', [taskId], (err, row) => {
        if (err) reject(err);
        else resolve(row?.count || 0);
      });
    });

    res.json({
      success: true,
      data: participants.map(p => ({
        user_wallet: p.user_wallet,
        user_name: p.user_name || `${p.user_wallet.slice(0, 6)}...${p.user_wallet.slice(-4)}`,
        youtube_username: p.youtube_username,
        verification_results: {
          like: p.like_status === 'like',
          comment: Boolean(p.comment_status),
          subscribe: Boolean(p.subscribe_status)
        },
        points_earned: p.points_earned,
        status: p.status,
        verification_time: p.verification_time
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching task participants:', error);
    res.status(500).json({
      success: false,
      error: '獲取參與者清單失敗'
    });
  }
});

/**
 * 更新任務狀態
 * PUT /api/kol-tasks/:taskId/status
 */
router.put('/:taskId/status', requireKOL, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { taskId } = req.params;
    const { status } = req.body;

    if (!['active', 'disabled', 'expired'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: '無效的狀態值'
      });
    }

    const result = await new Promise((resolve, reject) => {
      db.run(
        'UPDATE kol_tasks SET status = ? WHERE id = ? AND kol_wallet = ?',
        [status, taskId, req.session.user.wallet_address],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });

    if (result === 0) {
      return res.status(404).json({
        success: false,
        error: '找不到該任務'
      });
    }

    res.json({
      success: true,
      message: `任務狀態已更新為 ${status}`
    });

  } catch (error) {
    console.error('Error updating task status:', error);
    res.status(500).json({
      success: false,
      error: '更新任務狀態失敗'
    });
  }
});

/**
 * 刪除任務
 * DELETE /api/kol-tasks/:taskId
 */
router.delete('/:taskId', requireKOL, async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { taskId } = req.params;

    // 刪除相關數據
    await new Promise((resolve, reject) => {
      db.run('DELETE FROM task_participations WHERE task_id = ?', [taskId], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    await new Promise((resolve, reject) => {
      db.run('DELETE FROM oauth_sessions WHERE task_id = ?', [taskId], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    const result = await new Promise((resolve, reject) => {
      db.run(
        'DELETE FROM kol_tasks WHERE id = ? AND kol_wallet = ?',
        [taskId, req.session.user.wallet_address],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });

    if (result === 0) {
      return res.status(404).json({
        success: false,
        error: '找不到該任務'
      });
    }

    res.json({
      success: true,
      message: '任務已刪除'
    });

  } catch (error) {
    console.error('Error deleting task:', error);
    res.status(500).json({
      success: false,
      error: '刪除任務失敗'
    });
  }
});

// 6. 公開任務牆 - 給一般用戶瀏覽可用任務
router.get('/available', async (req, res) => {
  try {
    console.log('📋 Fetching available tasks for task wall...');
    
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

    const tasks = await new Promise((resolve, reject) => {
      db.all(sql, [parseInt(limit), offset], (err, rows) => {
        if (err) {
          console.error('Database error:', err);
          reject(err);
        } else {
          console.log(`✅ Found ${rows.length} available tasks`);
          resolve(rows || []);
        }
      });
    });

    // 格式化任務數據
    const formattedTasks = tasks.map(task => ({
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

    console.log('📤 Returning formatted tasks:', formattedTasks.length);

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
      error: 'Failed to fetch available tasks'
    });
  }
});

module.exports = router;