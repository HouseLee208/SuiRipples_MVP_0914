// 載入環境變數
require('dotenv').config();

const sqlite3 = require('sqlite3').verbose();
const youtubeTaskService = require('./services/youtubeTaskService');

async function updateOAuthUrls() {
  const db = new sqlite3.Database('./database.sqlite');

  try {
    console.log('🔍 開始檢查需要更新 OAuth URL 的任務...');

    // 查詢所有任務（強制重新生成）
    const tasksToUpdate = await new Promise((resolve, reject) => {
      db.all(
        'SELECT id, task_title FROM kol_tasks',
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });

    console.log(`📋 找到 ${tasksToUpdate.length} 個需要更新的任務`);

    if (tasksToUpdate.length === 0) {
      console.log('✅ 所有任務都已有 OAuth URL');
      return;
    }

    // 初始化 YouTube 服務
    await youtubeTaskService.initGoogleAPIs();

    // 為每個任務生成並更新 OAuth URL
    for (const task of tasksToUpdate) {
      try {
        console.log(`📝 正在為任務 "${task.task_title}" (${task.id}) 生成 OAuth URL...`);

        // 生成 OAuth URL
        const oauthUrl = await youtubeTaskService.generateOAuthUrl({
          taskId: task.id,
          userWallet: 'TASK_VERIFICATION',
          state: `task:${task.id}`
        });

        // 更新資料庫
        await new Promise((resolve, reject) => {
          db.run(
            'UPDATE kol_tasks SET oauth_url = ? WHERE id = ?',
            [oauthUrl, task.id],
            (err) => {
              if (err) reject(err);
              else resolve();
            }
          );
        });

        console.log(`✅ 任務 "${task.task_title}" OAuth URL 更新完成`);
      } catch (error) {
        console.error(`❌ 更新任務 "${task.task_title}" 失敗:`, error.message);
      }
    }

    console.log('🎉 OAuth URL 更新完成！');

  } catch (error) {
    console.error('❌ 更新過程發生錯誤:', error);
  } finally {
    db.close();
  }
}

// 執行更新
if (require.main === module) {
  updateOAuthUrls();
}

module.exports = updateOAuthUrls;