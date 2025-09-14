# 【MVP版本-持續改版中v0914_Demo版本】
1.使用sui clinet創建合約(Sui DEVNET)
2.KOL取得KOLCap後可建立Collection
3.一般用戶可Mint NFT
4.KOK可建立任務(Youtube)
5.擁有KOL NFT的用戶，可認證任務。
...
6.(完成認證後之AuthToken、NFT update開發中)。
# SuiRipples MVP - KOL任務管理平台

基於 Sui 區塊鏈的 KOL（Key Opinion Leader）任務管理與會員制 NFT 平台。

## 🌟 專案概述

SuiRipples 是一個創新的去中心化平台，讓 KOL 可以創建會員制 NFT 收藏品，並通過任務系統與粉絲互動。平台使用 Sui Move 智能合約，提供安全、透明的任務驗證和積分系統。

### 🎯 核心功能

- **KOL 會員制 NFT**: KOL 可以創建專屬的會員 NFT 收藏品
- **任務牆系統**: 發布和管理各種任務（影片觀看、社群互動等）
- **TaskAuthToken 機制**: 去中心化的任務驗證流程
- **積分系統**: NFT 持有者完成任務獲得積分獎勵
- **收益分成**: 透明的平台與 KOL 收益分配機制

## 🏗 技術架構

### 區塊鏈層 (Sui Network)
- **智能合約**: Sui Move 語言開發
- **網路**: Sui Devnet (測試網)
- **錢包整合**: 支援 Sui 錢包連接

### 前端 (React + TypeScript)
- **框架**: React 19.1.1 + TypeScript
- **構建工具**: Vite 7.1.2
- **區塊鏈整合**: @mysten/dapp-kit
- **路由**: React Router DOM
- **狀態管理**: @tanstack/react-query

### 後端 (Node.js + Express)
- **運行環境**: Node.js + Express 5.1.0
- **數據庫**: SQLite3
- **認證**: JWT + Session-based
- **API 整合**: YouTube Data API v3, Google OAuth
- **安全性**: Helmet, CORS, Rate Limiting

## 📦 項目結構

```
SuiRipples_MVP/
├── contracts/                 # Sui Move 智能合約
│   └── membership_nft/
│       ├── sources/
│       │   └── membership_nft.move
│       └── Move.toml
├── frontend/                  # React 前端應用
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── config/
│   │   └── hooks/
│   ├── .env.example
│   └── package.json
├── backend/                   # Node.js 後端 API
│   ├── config/
│   ├── routes/
│   ├── services/
│   ├── .env.example
│   └── package.json
└── docs/                      # 文檔資料
```

## 🚀 快速開始

### 環境要求

- Node.js 18+
- Sui CLI
- SQLite3

### 1. 安裝依賴

```bash
# 安裝前端依賴
cd frontend
npm install

# 安裝後端依賴
cd ../backend
npm install
```

### 2. 環境配置

**前端配置** (`frontend/.env`):
```env
# V2 合約配置
VITE_CONTRACT_PACKAGE_ID=0xe9e2fb74cbd39e68c00947acf26af0e6e82752aef47fddc4bc2c5be4efa338f4
VITE_CONTRACT_MODULE_NAME=membership_nft

# 網路配置
VITE_SUI_NETWORK=devnet
VITE_SUI_RPC_URL=https://fullnode.devnet.sui.io:443

# V2 GlobalTaskManager
VITE_GLOBAL_TASK_MANAGER_ID=0x5e75dfc154863c708181193d719ce0616b1a5877904d0804dbf652c9bbe71e0d

# Explorer 連結
VITE_EXPLORER_BASE_URL=https://suiscan.xyz/devnet

# 經濟參數
VITE_PLATFORM_FEE_RATE=1500
VITE_KOL_REVENUE_RATE=8500

# 合約版本
VITE_CONTRACT_VERSION=2.0
```

**後端配置** (`backend/.env`):
```env
# 應用配置
PORT=3001
NODE_ENV=development

# 安全配置
JWT_SECRET=your_jwt_secret_here
SESSION_SECRET=your_session_secret_here

# Google API
YOUTUBE_API_KEY=your_youtube_api_key
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Sui 網路配置
SUI_RPC_URL=https://fullnode.devnet.sui.io:443
SUI_NETWORK=devnet
```

### 3. 啟動服務

```bash
# 啟動後端服務 (Port 3001)
cd backend
npm start

# 啟動前端服務 (Port 5173)
cd frontend
npm run dev
```

### 4. 部署智能合約 (可選)

```bash
cd contracts/membership_nft
sui move build
sui client publish --gas-budget 100000000
```

## 🔧 主要功能說明

### TaskAuthToken 工作流程

1. **任務提交**: 用戶完成任務後提交證明
2. **Token 創建**: 系統創建 TaskAuthToken
3. **Token 轉移**: Token 轉移給對應的 KOL
4. **KOL 驗證**: KOL 驗證任務完成情況
5. **積分發放**: 驗證通過後，NFT 積分更新

### V2 架構改進

- **GlobalTaskManager**: 解決物件所有權問題
- **統一環境配置**: 集中管理合約地址和參數
- **向後相容**: 支持 V1 和 V2 任務批准方式

## 🛠 開發指南

### 智能合約開發

```bash
# 編譯合約
sui move build

# 運行測試
sui move test

# 部署到 devnet
sui client publish --gas-budget 100000000
```

### 前端開發

```bash
# 開發模式
npm run dev

# 建構生產版本
npm run build

# 代碼檢查
npm run lint
```

### 後端開發

```bash
# 開發模式（熱重載）
npm run dev

# 生產模式
npm start

# 建構 TypeScript
npm run build
```

## 📋 API 端點

### 認證相關
- `POST /api/auth/login` - 錢包登入
- `GET /api/auth/status` - 檢查認證狀態
- `POST /api/auth/logout` - 登出

### KOL 管理
- `GET /api/kol/collections` - 獲取 KOL 收藏品
- `POST /api/kol/tasks` - 創建任務
- `GET /api/kol/tasks/:id/participations` - 獲取任務參與者

### 任務相關
- `GET /api/tasks` - 獲取可用任務
- `POST /api/tasks/participate` - 參與任務
- `POST /api/tasks/approve` - 批准任務（KOL）

### NFT 相關
- `GET /api/nft/user/:address` - 獲取用戶 NFT
- `GET /api/nft/marketplace` - 獲取市場數據

## 🔐 安全特性

- **錢包簽名驗證**: 使用 Sui 錢包簽名進行身份驗證
- **Session 管理**: 安全的 session-based 認證
- **率限制**: API 調用頻率限制
- **CORS 配置**: 跨域資源共享安全配置
- **Helmet 保護**: HTTP 安全頭部配置

## 🧪 測試

### 智能合約測試
```bash
cd contracts/membership_nft
sui move test
```

### 前端測試
```bash
cd frontend
npm run test
```

### 後端測試
```bash
cd backend
npm run test
```

## 🚦 部署

### 前端部署 (Vercel/Netlify)
```bash
npm run build
# 部署 dist/ 目錄
```

### 後端部署 (Railway/Heroku)
```bash
npm run build
npm start
```

### 合約部署 (Sui Mainnet)
```bash
sui client switch --env mainnet
sui client publish --gas-budget 100000000
```

## 📝 版本歷史

### V2.0 (Current)
- ✅ GlobalTaskManager 架構
- ✅ 統一環境變數管理
- ✅ 修復 TaskAuthToken 物件所有權問題
- ✅ 改進的錯誤處理

### V1.0
- 基礎 KOL NFT 功能
- 任務牆系統
- TaskAuthToken 機制
- YouTube 整合

## 🤝 貢獻指南

1. Fork 此專案
2. 創建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 開啟 Pull Request

## 📄 許可證

此專案使用 MIT 許可證。詳見 [LICENSE](LICENSE) 文件。

## 📞 支援與聯繫

- **GitHub Issues**: 報告 bug 或功能請求
- **文檔**: 查看 `/docs` 目錄了解更多技術細節
- **智能合約**: 部署在 Sui Devnet

## 🔗 相關連結

- [Sui Network](https://sui.io/)
- [Sui Move 文檔](https://docs.sui.io/concepts/sui-move-concepts)
- [React 文檔](https://react.dev/)
- [TypeScript 文檔](https://www.typescriptlang.org/)

---

**⚠️ 注意**: 此專案目前處於 MVP 階段，部署在測試網路上。請勿在生產環境中使用真實資金。