const express = require('express');
const router = express.Router();
const youtubeTaskService = require('../services/youtubeTaskService');
const crypto = require('crypto');

/**
 * Google OAuth 回調處理
 * GET /auth/google/callback
 */
router.get('/google/callback', async (req, res) => {
  const db = req.app.locals.db;
  
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.status(400).send(`
        <html>
          <head><title>授權失敗</title></head>
          <body style="font-family: Arial, sans-serif; padding: 20px; text-align: center;">
            <h2>❌ 授權失敗</h2>
            <p>用戶取消了授權或發生錯誤</p>
            <p>錯誤信息: ${error}</p>
            <button onclick="window.close()">關閉視窗</button>
          </body>
        </html>
      `);
    }

    if (!code || !state) {
      return res.status(400).send(`
        <html>
          <head><title>參數錯誤</title></head>
          <body style="font-family: Arial, sans-serif; padding: 20px; text-align: center;">
            <h2>❌ 參數錯誤</h2>
            <p>缺少必要的授權參數</p>
            <button onclick="window.close()">關閉視窗</button>
          </body>
        </html>
      `);
    }

    // 處理 OAuth 回調
    const { tokens, stateData } = await youtubeTaskService.handleAuthCallback(code, state);
    let { taskId, userWallet } = stateData;

    // 如果 userWallet 為 null，從數據庫查找
    if (!userWallet) {
      const participation = await new Promise((resolve, reject) => {
        db.get('SELECT user_wallet FROM task_participations WHERE task_id = ? AND user_wallet IS NOT NULL ORDER BY id DESC LIMIT 1',
               [taskId], (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
      });
      userWallet = participation?.user_wallet;
      console.log('🔍 Found userWallet from database:', userWallet);
    }

    // 如果還是找不到，並且這是來自已登入用戶的請求，使用會話中的用戶錢包
    if (!userWallet && req.session?.user?.wallet_address) {
      userWallet = req.session.user.wallet_address;
      console.log('🔍 Using userWallet from session:', userWallet);
    }

    // 如果仍然無法找到 userWallet，報錯
    if (!userWallet) {
      console.error('❌ Cannot find userWallet for task:', taskId);
      return res.status(400).send(`
        <html>
          <head><title>參數錯誤</title></head>
          <body style="font-family: Arial, sans-serif; padding: 20px; text-align: center;">
            <h2>❌ 無法識別用戶</h2>
            <p>無法找到對應的用戶錢包地址，請重新開始驗證流程</p>
            <button onclick="window.close()">關閉視窗</button>
          </body>
        </html>
      `);
    }

    // 驗證任務和用戶
    const task = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM kol_tasks WHERE id = ?', [taskId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!task) {
      return res.status(404).send(`
        <html>
          <head><title>任務不存在</title></head>
          <body style="font-family: Arial, sans-serif; padding: 20px; text-align: center;">
            <h2>❌ 任務不存在</h2>
            <p>找不到指定的任務</p>
            <button onclick="window.close()">關閉視窗</button>
          </body>
        </html>
      `);
    }

    // 獲取用戶 YouTube 資訊
    const userYouTubeInfo = await youtubeTaskService.getUserYouTubeInfo(tokens.access_token);

    // 執行任務驗證
    const verificationResults = await youtubeTaskService.performTaskVerification(task, tokens.access_token);

    // 保存 OAuth 會話
    const sessionId = crypto.randomUUID();
    await new Promise((resolve, reject) => {
      const sql = `INSERT INTO oauth_sessions 
        (session_id, task_id, user_wallet, access_token, refresh_token, token_expires_at, state_data)
        VALUES (?, ?, ?, ?, ?, ?, ?)`;
      
      const expiresAt = tokens.expiry_date 
        ? new Date(tokens.expiry_date).toISOString() 
        : new Date(Date.now() + 3600000).toISOString(); // 1小時後過期
      
      db.run(sql, [
        sessionId,
        taskId,
        userWallet,
        tokens.access_token,
        tokens.refresh_token,
        expiresAt,
        JSON.stringify(stateData)
      ], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // 檢查是否存在參與記錄，如果不存在則創建
    const existingParticipation = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM task_participations WHERE task_id = ? AND user_wallet = ?',
             [taskId, userWallet], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!existingParticipation) {
      // 創建新的參與記錄
      await new Promise((resolve, reject) => {
        const sql = `INSERT INTO task_participations
          (task_id, user_id, user_wallet, youtube_channel_id, youtube_username, like_status,
           comment_status, subscribe_status, points_earned, status, oauth_session_id, verification_time)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'oauth_completed', ?, datetime('now'))`;

        // 查找用戶 ID
        db.get('SELECT id FROM users WHERE wallet_address = ?', [userWallet], (err, userRow) => {
          if (err) {
            reject(err);
            return;
          }
          const userId = userRow?.id;

          db.run(sql, [
            taskId,
            userId,
            userWallet,
            userYouTubeInfo.channelId,
            userYouTubeInfo.channelTitle,
            verificationResults.like_status,
            verificationResults.comment_status ? 1 : 0,
            verificationResults.subscribe_status ? 1 : 0,
            verificationResults.points_earned,
            sessionId
          ], (err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      });
    } else {
      // 更新現有的參與記錄
      await new Promise((resolve, reject) => {
        const sql = `UPDATE task_participations SET
          youtube_channel_id = ?,
          youtube_username = ?,
          like_status = ?,
          comment_status = ?,
          subscribe_status = ?,
          points_earned = ?,
          status = 'oauth_completed',
          oauth_session_id = ?,
          verification_time = datetime('now')
          WHERE task_id = ? AND user_wallet = ?`;

        db.run(sql, [
          userYouTubeInfo.channelId,
          userYouTubeInfo.channelTitle,
          verificationResults.like_status,
          verificationResults.comment_status ? 1 : 0,
          verificationResults.subscribe_status ? 1 : 0,
          verificationResults.points_earned,
          sessionId,
          taskId,
          userWallet
        ], (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }

    // 顯示驗證結果頁面
    const resultHTML = `
      <html>
        <head>
          <title>驗證完成</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; text-align: center; background: #f5f5f5; }
            .container { max-width: 500px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .success { color: #28a745; }
            .partial { color: #ffc107; }
            .failed { color: #dc3545; }
            .result-item { margin: 10px 0; padding: 10px; border-radius: 5px; background: #f8f9fa; }
            .points { font-size: 24px; font-weight: bold; margin: 20px 0; }
            button { background: #007bff; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer; margin: 10px; }
            button:hover { background: #0056b3; }
          </style>
        </head>
        <body>
          <div class="container">
            <h2>🎉 任務驗證完成</h2>
            <p><strong>任務：</strong>${task.task_title}</p>
            <p><strong>YouTube 頻道：</strong>${userYouTubeInfo.channelTitle}</p>
            
            <div class="result-item">
              <h3>驗證結果：</h3>
              ${task.check_like ? `
                <p class="${verificationResults.like_status === 'like' ? 'success' : 'failed'}">
                  ${verificationResults.like_status === 'like' ? '✅' : '❌'} 按讚: ${verificationResults.like_status === 'like' ? '已按讚' : '未按讚'}
                </p>
              ` : ''}
              
              ${task.check_comment ? `
                <p class="${verificationResults.comment_status ? 'success' : 'failed'}">
                  ${verificationResults.comment_status ? '✅' : '❌'} 留言: ${verificationResults.comment_status ? '已留言' : '未留言'}
                </p>
              ` : ''}
              
              ${task.check_subscribe ? `
                <p class="${verificationResults.subscribe_status ? 'success' : 'failed'}">
                  ${verificationResults.subscribe_status ? '✅' : '❌'} 訂閱: ${verificationResults.subscribe_status ? '已訂閱' : '未訂閱'}
                </p>
              ` : ''}
            </div>
            
            <div class="points ${verificationResults.points_earned > 0 ? 'success' : 'failed'}">
              獲得積分: ${verificationResults.points_earned} / ${task.reward_points}
            </div>
            
            <p style="color: #666; font-size: 14px;">
              ${verificationResults.points_earned === task.reward_points 
                ? '恭喜！您完成了所有要求的互動' 
                : '部分互動未完成，請確認是否已完成所有要求的操作'
              }
            </p>
            
            <button onclick="closeWindow()">關閉視窗</button>
            <button onclick="window.location.reload()">重新驗證</button>
            <button onclick="saveVerificationResult()" id="saveResultBtn" style="background: #007bff;">✅ 保存驗證結果</button>
          </div>
          <script>
            // 通知父視窗驗證完成
            function notifyParent() {
              try {
                if (window.opener) {
                  window.opener.postMessage({
                    type: 'OAUTH_COMPLETE',
                    success: true,
                    points: ${verificationResults.points_earned},
                    maxPoints: ${task.reward_points}
                  }, 'http://localhost:5173');
                }
              } catch (e) {
                console.log('無法通知父視窗:', e);
              }
            }

            function closeWindow() {
              notifyParent();
              setTimeout(() => window.close(), 500);
            }

            // 保存驗證結果函數
            function saveVerificationResult() {
              const btn = document.getElementById('saveResultBtn');
              btn.textContent = '保存中...';
              btn.disabled = true;

              const verificationData = {
                taskId: '${taskId}',
                userWallet: '${userWallet}',
                kolWallet: '${task.kol_wallet}',
                points_earned: ${verificationResults.points_earned},
                max_points: ${task.reward_points},
                like_status: '${verificationResults.like_status}',
                comment_status: ${verificationResults.comment_status ? 'true' : 'false'},
                subscribe_status: ${verificationResults.subscribe_status ? 'true' : 'false'},
                youtube_channel_id: '${userYouTubeInfo.channelId}',
                youtube_username: '${userYouTubeInfo.channelTitle}',
                verification_time: new Date().toISOString()
              };

              console.log('💾 保存驗證結果:', verificationData);

              fetch('/api/tasks/save-verification', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(verificationData)
              })
              .then(response => response.json())
              .then(data => {
                console.log('✅ 驗證結果保存成功:', data);
                btn.textContent = '✅ 已保存';
                btn.style.background = '#28a745';
                btn.disabled = true;

                // 通知父視窗刷新任務狀態
                try {
                  if (window.opener) {
                    window.opener.postMessage({
                      type: 'VERIFICATION_SAVED',
                      taskId: '${taskId}',
                      success: true
                    }, 'http://localhost:5173');
                    console.log('✅ 已通知主頁面刷新任務狀態');
                  }
                } catch (e) {
                  console.log('通知父視窗時出錯:', e);
                }
              })
              .catch(error => {
                console.error('❌ 保存驗證結果失敗:', error);
                btn.textContent = '❌ 保存失敗';
                btn.style.background = '#dc3545';
                btn.disabled = false;
              });
            }

            // 頁面載入時自動通知
            window.onload = notifyParent;
          </script>
        </body>
      </html>
    `;

    res.send(resultHTML);

  } catch (error) {
    console.error('OAuth callback error:', error);
    res.status(500).send(`
      <html>
        <head><title>驗證錯誤</title></head>
        <body style="font-family: Arial, sans-serif; padding: 20px; text-align: center;">
          <h2>❌ 驗證過程發生錯誤</h2>
          <p>錯誤信息: ${error.message}</p>
          <p style="font-size: 14px; color: #666;">
            授權碼已過期或已使用，請重新開始驗證流程
          </p>
          <button onclick="closeWindow()">關閉視窗</button>
          <button onclick="retryAuth()" style="background: #ff9800; margin-left: 10px;">重新驗證</button>
          <script>
            console.log('💥 OAuth 錯誤頁面載入:', {
              error: '${error.message}',
              hasOpener: !!window.opener,
              url: window.location.href
            });

            function notifyParent() {
              try {
                if (window.opener) {
                  window.opener.postMessage({
                    type: 'OAUTH_COMPLETE',
                    success: false,
                    error: '${error.message}'
                  }, 'http://localhost:5173');
                  console.log('✅ 錯誤通知已發送到父視窗');
                } else {
                  console.log('❌ 找不到父視窗');
                }
              } catch (e) {
                console.log('無法通知父視窗:', e);
              }
            }

            function closeWindow() {
              console.log('🚪 關閉錯誤視窗');
              notifyParent();
              setTimeout(() => window.close(), 500);
            }

            function retryAuth() {
              console.log('🔄 重新開始授權流程');
              if (window.opener) {
                window.opener.postMessage({
                  type: 'RETRY_AUTH',
                  message: '用戶要求重新驗證'
                }, 'http://localhost:5173');
              }
              closeWindow();
            }

            window.onload = notifyParent;
          </script>
        </body>
      </html>
    `);
  }
});

module.exports = router;