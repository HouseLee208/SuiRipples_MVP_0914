const sqlite3 = require('sqlite3').verbose();

async function checkOAuthUrl() {
  const db = new sqlite3.Database('./database.sqlite');

  try {
    console.log('🔍 檢查任務的 OAuth URL...');

    // 查詢任務的 OAuth URL
    const task = await new Promise((resolve, reject) => {
      db.get(
        'SELECT id, task_title, oauth_url FROM kol_tasks WHERE task_title = "Sui Lesson 1"',
        [],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });

    if (task) {
      console.log('📋 任務資訊:');
      console.log(`   ID: ${task.id}`);
      console.log(`   標題: ${task.task_title}`);
      console.log(`   OAuth URL: ${task.oauth_url}`);

      if (task.oauth_url) {
        console.log('\n📎 OAuth URL 詳細分析:');
        const url = new URL(task.oauth_url);
        console.log(`   Base URL: ${url.origin}${url.pathname}`);
        console.log(`   參數:`);
        url.searchParams.forEach((value, key) => {
          console.log(`     ${key}: ${value}`);
        });
      }
    } else {
      console.log('❌ 找不到該任務');
    }

  } catch (error) {
    console.error('❌ 檢查過程發生錯誤:', error);
  } finally {
    db.close();
  }
}

checkOAuthUrl();