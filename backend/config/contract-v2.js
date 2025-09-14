// Sui合約配置文件 V2（包含任務管理系統修復）
const CONTRACT_CONFIG_V2 = {
  // 合約基本資訊
  PACKAGE_ID: '0xe9e2fb74cbd39e68c00947acf26af0e6e82752aef47fddc4bc2c5be4efa338f4',
  MODULE_NAME: 'membership_nft',

  // 網路配置
  NETWORK: 'devnet',
  RPC_URL: 'https://fullnode.devnet.sui.io:443',

  // 重要物件ID
  UPGRADE_CAP: '0xa2d640bb38cf6aa71e5a9731acc8aadaad216df43ab374df4ad9185e5ccbcfa6',
  PUBLISHER: '0x6d6a7e3cc579e8cb0cea8a166b582481e58944360cb7811091e647d8ffb284d9',
  DISPLAY: '0x8ce67881e9c878dd7b87aa226b56dc3120d7323068a0e1fc779cb06443d1330e',

  // 部署資訊
  DEPLOY_TX: 'CARbzyWmm2chVx75C7ghbLZF8nt2xsFo3GTvsAGNqf1f',
  DEPLOYER: '0xb2f9af2298ff4c10fcbd6d038ac8923a305c3b1694852e8bc2d23d68865b15c8',
  DEPLOY_TIME: '2025-09-14T04:46:22Z',

  // Explorer鏈接
  EXPLORER_BASE: 'https://suiscan.xyz/devnet',

  // 經濟參數
  PLATFORM_FEE_RATE: 1500, // 15% (basis points)
  KOL_REVENUE_RATE: 8500,  // 85% (basis points)

  // V2 新功能
  VERSION: '2.0',
  GLOBAL_TASK_MANAGER_ID: '0x5e75dfc154863c708181193d719ce0616b1a5877904d0804dbf652c9bbe71e0d',
  FEATURES: {
    GLOBAL_TASK_MANAGER: true,
    TASK_APPROVAL_V2: true,
    OWNERSHIP_ISSUE_FIXED: true,
  },

  // V2 函數名稱
  FUNCTIONS: {
    // 既有功能
    REGISTER_KOL: 'register_kol',
    CREATE_COLLECTION: 'public_create_collection',
    MINT_NFT: 'public_mint_nft',
    SUBMIT_TASK_AUTH: 'public_submit_task_auth',

    // V2 新功能
    CREATE_GLOBAL_TASK_MANAGER: 'create_global_task_manager',
    APPROVE_TASK_V2: 'public_approve_task_v2',
    GET_MEMBER_NFT_TASKS: 'get_member_nft_tasks',
    GET_MEMBER_NFT_POINTS: 'get_member_nft_points',

    // 舊版本（有問題但保留兼容性）
    APPROVE_TASK_V1: 'public_approve_and_update_task',
  }
};

module.exports = CONTRACT_CONFIG_V2;