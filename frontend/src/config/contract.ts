/**
 * 統一的合約配置管理
 * 使用環境變數來管理不同環境的合約地址和參數
 */

interface ContractConfig {
  packageId: string;
  moduleName: string;
  network: string;
  rpcUrl: string;
  globalTaskManagerId: string;
  explorerBaseUrl: string;
  platformFeeRate: number;
  kolRevenueRate: number;
  version: string;
}

// 從環境變數讀取配置
const getContractConfig = (): ContractConfig => {
  const packageId = import.meta.env.VITE_CONTRACT_PACKAGE_ID;
  const moduleName = import.meta.env.VITE_CONTRACT_MODULE_NAME;
  const network = import.meta.env.VITE_SUI_NETWORK;
  const rpcUrl = import.meta.env.VITE_SUI_RPC_URL;
  const globalTaskManagerId = import.meta.env.VITE_GLOBAL_TASK_MANAGER_ID;
  const explorerBaseUrl = import.meta.env.VITE_EXPLORER_BASE_URL;
  const platformFeeRate = parseInt(import.meta.env.VITE_PLATFORM_FEE_RATE || '1500');
  const kolRevenueRate = parseInt(import.meta.env.VITE_KOL_REVENUE_RATE || '8500');
  const version = import.meta.env.VITE_CONTRACT_VERSION || '2.0';

  // 驗證必需的環境變數
  if (!packageId) {
    throw new Error('VITE_CONTRACT_PACKAGE_ID is required');
  }
  if (!moduleName) {
    throw new Error('VITE_CONTRACT_MODULE_NAME is required');
  }
  if (!globalTaskManagerId) {
    throw new Error('VITE_GLOBAL_TASK_MANAGER_ID is required');
  }

  return {
    packageId,
    moduleName,
    network: network || 'devnet',
    rpcUrl: rpcUrl || 'https://fullnode.devnet.sui.io:443',
    globalTaskManagerId,
    explorerBaseUrl: explorerBaseUrl || 'https://suiscan.xyz/devnet',
    platformFeeRate,
    kolRevenueRate,
    version,
  };
};

// 導出配置實例
export const CONTRACT_CONFIG = getContractConfig();

// 導出常用的合約函數名稱
export const CONTRACT_FUNCTIONS = {
  // KOL 管理
  REGISTER_KOL: 'register_kol',
  CREATE_COLLECTION: 'public_create_collection',
  WITHDRAW_EARNINGS: 'public_withdraw_earnings',

  // NFT 操作
  MINT_NFT: 'public_mint_nft',

  // 任務管理 V1 (有物件所有權問題)
  SUBMIT_TASK_AUTH: 'public_submit_task_auth',
  APPROVE_TASK_V1: 'public_approve_and_update_task',

  // 任務管理 V2 (修復版本)
  CREATE_GLOBAL_TASK_MANAGER: 'create_global_task_manager',
  APPROVE_TASK_V2: 'public_approve_task_v2',
  GET_MEMBER_NFT_TASKS: 'get_member_nft_tasks',
  GET_MEMBER_NFT_POINTS: 'get_member_nft_points',
} as const;

// 導出工具函數
export const getExplorerUrl = (objectId: string): string => {
  return `${CONTRACT_CONFIG.explorerBaseUrl}/object/${objectId}`;
};

export const getTxExplorerUrl = (txDigest: string): string => {
  return `${CONTRACT_CONFIG.explorerBaseUrl}/tx/${txDigest}`;
};

// 開發模式下輸出配置信息
if (import.meta.env.DEV) {
  console.log('🚀 Contract Config Loaded:', {
    packageId: CONTRACT_CONFIG.packageId,
    version: CONTRACT_CONFIG.version,
    network: CONTRACT_CONFIG.network,
    globalTaskManagerId: CONTRACT_CONFIG.globalTaskManagerId,
  });
}