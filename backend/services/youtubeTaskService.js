// 不在頂層導入 googleapis，避免啟動時卡住
// const { google } = require('googleapis');

class YouTubeTaskService {
    constructor() {
        // 完全延遲初始化
        this.google = null;
        this.youtube = null;
        this.apiKey = process.env.YOUTUBE_API_KEY;
        this.oauth2Client = null;
        console.log('🔑 YouTube API Key loaded:', this.apiKey ? 'YES (' + this.apiKey.substring(0, 10) + '...)' : 'NO - MISSING!');
        console.log('🔐 Google Client ID loaded:', process.env.GOOGLE_CLIENT_ID ? 'YES' : 'NO');
    }

    // 動態載入 Google APIs（只在需要時才 require）
    async initGoogleAPIs() {
        try {
            if (!this.google) {
                console.log('📚 Dynamic loading googleapis...');
                const googleapis = require('googleapis');
                this.google = googleapis.google;
                console.log('✅ Googleapis loaded successfully');
            }

            if (!this.youtube) {
                this.youtube = this.google.youtube('v3');
            }

            if (!this.oauth2Client) {
                this.oauth2Client = new this.google.auth.OAuth2(
                    process.env.GOOGLE_CLIENT_ID,
                    process.env.GOOGLE_CLIENT_SECRET,
                    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/auth/google/callback'
                );
            }

            return true;
        } catch (error) {
            console.error('❌ Failed to load googleapis:', error.message);
            throw new Error('YouTube 服務暫時無法使用，請稍後再試');
        }
    }

    /**
     * 從 YouTube URL 提取影片 ID
     */
    extractVideoIdFromUrl(url) {
        const patterns = [
            /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
            /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/
        ];

        for (const pattern of patterns) {
            const match = url.match(pattern);
            if (match) {
                return match[1];
            }
        }

        if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
            return url;
        }

        throw new Error('無效的 YouTube 連結');
    }

    /**
     * 獲取影片基本資訊（僅用於任務創建）
     */
    async getVideoBasicInfo(videoId) {
        try {
            await this.initGoogleAPIs();
            const response = await this.youtube.videos.list({
                key: this.apiKey,
                part: 'snippet',
                id: videoId
            });

            if (!response.data.items || response.data.items.length === 0) {
                throw new Error('找不到該影片');
            }

            const video = response.data.items[0];
            return {
                video_id: videoId,
                title: video.snippet.title,
                channel_id: video.snippet.channelId,
                channel_title: video.snippet.channelTitle,
                thumbnail_url: video.snippet.thumbnails?.high?.url || video.snippet.thumbnails?.default?.url
            };

        } catch (error) {
            console.error('Error fetching video basic info:', error);
            throw new Error('無法獲取影片資訊：' + error.message);
        }
    }

    /**
     * 生成 Google OAuth 授權 URL
     */
    async generateOAuthUrl(options = {}) {
        await this.initGoogleAPIs();
        const { taskId, userWallet, state } = options;

        const scopes = [
            'https://www.googleapis.com/auth/youtube.readonly',
            'https://www.googleapis.com/auth/youtube'
        ];

        const authUrl = this.oauth2Client.generateAuthUrl({
            access_type: 'offline',
            scope: scopes,
            state: state || `${taskId}:${userWallet}`,
            prompt: 'consent'
        });

        console.log('🔗 Generated OAuth URL with scopes:', scopes);
        return authUrl;
    }

    /**
     * 檢查用戶對影片的按讚狀態
     */
    async checkUserLikeStatus(videoId, accessToken) {
        try {
            await this.initGoogleAPIs();
            this.oauth2Client.setCredentials({ access_token: accessToken });

            const response = await this.youtube.videos.getRating({
                auth: this.oauth2Client,
                id: videoId
            });

            return response.data.items?.[0]?.rating || 'none';
        } catch (error) {
            console.error('Error checking like status:', error);
            return 'none';
        }
    }

    /**
     * 檢查用戶是否對影片留言
     */
    async checkUserComments(videoId, accessToken) {
        try {
            await this.initGoogleAPIs();
            this.oauth2Client.setCredentials({ access_token: accessToken });

            const response = await this.youtube.commentThreads.list({
                auth: this.oauth2Client,
                part: 'snippet',
                videoId: videoId,
                mine: true,
                maxResults: 1
            });

            return response.data.items && response.data.items.length > 0;
        } catch (error) {
            console.error('Error checking comments:', error);
            return false;
        }
    }

    /**
     * 檢查用戶是否訂閱頻道
     */
    async checkUserSubscription(channelId, accessToken) {
        try {
            await this.initGoogleAPIs();
            this.oauth2Client.setCredentials({ access_token: accessToken });

            const response = await this.youtube.subscriptions.list({
                auth: this.oauth2Client,
                part: 'snippet',
                mine: true,
                forChannelId: channelId,
                maxResults: 1
            });

            return response.data.items && response.data.items.length > 0;
        } catch (error) {
            console.error('Error checking subscription:', error);
            return false;
        }
    }

    /**
     * 獲取用戶的 YouTube 頻道資訊
     */
    async getUserYouTubeInfo(accessToken) {
        try {
            // 確保 Google APIs 已初始化
            await this.initGoogleAPIs();

            this.oauth2Client.setCredentials({ access_token: accessToken });

            const response = await this.youtube.channels.list({
                auth: this.oauth2Client,
                part: 'snippet',
                mine: true
            });

            if (!response.data.items || response.data.items.length === 0) {
                throw new Error('找不到該用戶的 YouTube 頻道');
            }

            const channel = response.data.items[0];
            return {
                channelId: channel.id,
                channelTitle: channel.snippet.title,
                customUrl: channel.snippet.customUrl,
                thumbnailUrl: channel.snippet.thumbnails?.high?.url || channel.snippet.thumbnails?.default?.url
            };
        } catch (error) {
            console.error('Error getting user YouTube info:', error);
            throw error;
        }
    }

    /**
     * 執行完整的任務驗證
     */
    async performTaskVerification(task, accessToken) {
        try {
            // 確保 Google APIs 已初始化
            await this.initGoogleAPIs();

            const results = {
                like_status: 'none',
                comment_status: false,
                subscribe_status: false,
                points_earned: 0
            };

            // 執行各項檢查
            if (task.check_like) {
                results.like_status = await this.checkUserLikeStatus(task.video_id, accessToken);
            }

            if (task.check_comment) {
                results.comment_status = await this.checkUserComments(task.video_id, accessToken);
            }

            if (task.check_subscribe) {
                results.subscribe_status = await this.checkUserSubscription(task.channel_id, accessToken);
            }

            // 計算獲得的積分
            if (task.check_like && results.like_status === 'like') {
                results.points_earned += Math.floor(task.reward_points * 0.3);
            }
            if (task.check_comment && results.comment_status) {
                results.points_earned += Math.floor(task.reward_points * 0.3);
            }
            if (task.check_subscribe && results.subscribe_status) {
                results.points_earned += Math.floor(task.reward_points * 0.4);
            }

            return results;

        } catch (error) {
            console.error('Error performing task verification:', error);
            throw error;
        }
    }

    /**
     * 獲取 OAuth 授權 URL
     */
    getAuthUrl(taskId, userWallet) {
        const scopes = [
            'https://www.googleapis.com/auth/youtube.readonly',
            'https://www.googleapis.com/auth/youtube.force-ssl'
        ];

        const state = Buffer.from(JSON.stringify({
            taskId,
            userWallet,
            timestamp: Date.now()
        })).toString('base64');

        return this.oauth2Client.generateAuthUrl({
            access_type: 'offline',
            scope: scopes,
            state: state,
            prompt: 'consent'
        });
    }

    /**
     * 處理 OAuth 回調
     */
    async handleAuthCallback(code, state) {
        try {
            // 確保 Google APIs 已初始化
            await this.initGoogleAPIs();

            // 使用 getToken 方法而不是 getAccessToken
            const tokenResponse = await this.oauth2Client.getToken(code);
            const tokens = tokenResponse.tokens;

            console.log('✅ OAuth tokens received:', {
                access_token: tokens.access_token ? 'YES' : 'NO',
                refresh_token: tokens.refresh_token ? 'YES' : 'NO'
            });

            // 解析 state 參數
            let stateData;
            try {
                // 嘗試解析 base64 編碼的 state
                stateData = JSON.parse(Buffer.from(state, 'base64').toString());
            } catch (parseError) {
                // 如果失敗，嘗試直接解析（可能是簡單字串格式）
                console.log('State parsing as base64 failed, trying direct parsing:', state);
                if (state.includes(':')) {
                    const [taskPrefix, taskId] = state.split(':');
                    console.log('📋 Extracted from state:', { taskPrefix, taskId });
                    // 如果是 task:taskId 格式，使用 taskId
                    // 如果是 taskId:userWallet 格式，第一個是 taskId，第二個是 userWallet
                    if (taskPrefix === 'task') {
                        stateData = { taskId, userWallet: null };
                    } else {
                        // 假設是 taskId:userWallet 格式
                        stateData = { taskId: taskPrefix, userWallet: taskId };
                    }
                } else {
                    stateData = { taskId: state, userWallet: null };
                }
            }

            console.log('📋 Parsed state data:', { taskId: stateData.taskId, userWallet: stateData.userWallet });

            return {
                tokens,
                stateData
            };
        } catch (error) {
            console.error('Error handling auth callback:', error);
            throw error;
        }
    }

    /**
     * 緩存影片基本資訊（僅基本不變資訊）
     */
    async cacheVideoBasicInfo(videoInfo, db) {
        return new Promise((resolve, reject) => {
            const sql = `INSERT OR REPLACE INTO youtube_videos 
                (video_id, title, channel_id, channel_title, cached_at)
                VALUES (?, ?, ?, ?, datetime('now'))`;
            
            db.run(sql, [
                videoInfo.video_id,
                videoInfo.title,
                videoInfo.channel_id,
                videoInfo.channel_title
            ], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    }

    /**
     * 獲取緩存的影片基本資訊
     */
    async getCachedVideoBasicInfo(videoId, db) {
        return new Promise((resolve, reject) => {
            db.get('SELECT video_id, title, channel_id, channel_title FROM youtube_videos WHERE video_id = ?', [videoId], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }
}

module.exports = new YouTubeTaskService();