// Sui合約配置文件
const CONTRACT_CONFIG = {
  // 合約基本資訊
  PACKAGE_ID: '0x7b9003ec3a4f8c483bbf435e3001ebc9fb8a6459add489e207c1dfd415e16e3c',
  MODULE_NAME: 'membership_nft',
  
  // 網路配置
  NETWORK: 'devnet',
  RPC_URL: 'https://fullnode.devnet.sui.io:443',
  
  // 重要物件ID
  UPGRADE_CAP: '0x2e84ee21fe924d2d6aa0d1993b0f512b7e3cc2af23030cb164d668299848419e',
  PUBLISHER: '0x3b8b829d33d6b334a072d3ac76b173fe7509c52e647b53c598311643f16501e8',
  DISPLAY: '0xdb24f23c66bc1df44e44d075ac900fb12edde8c84b75c2a6e75a24175d62dd0b',
  
  // 部署資訊
  DEPLOY_TX: 'EastFCA4jaXiEkKrhcStaQUmaAzhV3etXhXy5ZKmi1EC',
  DEPLOYER: '0xb2f9af2298ff4c10fcbd6d038ac8923a305c3b1694852e8bc2d23d68865b15c8',
  DEPLOY_TIME: '2025-09-10T13:18:45Z',
  
  // Explorer鏈接
  EXPLORER_BASE: 'https://suiscan.xyz/devnet',
  
  // 經濟參數
  PLATFORM_FEE_RATE: 1500, // 15% (basis points)
  KOL_REVENUE_RATE: 8500,  // 85% (basis points)
};

module.exports = CONTRACT_CONFIG;