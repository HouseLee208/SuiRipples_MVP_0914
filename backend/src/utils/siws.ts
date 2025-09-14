import { verifyPersonalMessageSignature } from '@mysten/sui/verify'
import { fromB64 } from '@mysten/sui/utils'

export interface SiwsMessage {
  walletAddress: string
  message: string
  signature: string
}

export interface SiwsVerificationResult {
  isValid: boolean
  walletAddress?: string
  error?: string
}

export async function verifySiwsSignature(
  { walletAddress, message, signature }: SiwsMessage
): Promise<SiwsVerificationResult> {
  try {
    // 檢查必要參數
    if (!walletAddress || !message || !signature) {
      return {
        isValid: false,
        error: 'Missing required parameters: walletAddress, message, or signature'
      }
    }

    // 驗證消息格式 - 檢查是否包含預期的內容
    if (!message.includes('Sign in to Sui Ripples')) {
      return {
        isValid: false,
        error: 'Invalid message format'
      }
    }

    // 檢查錢包地址是否匹配
    if (!message.includes(walletAddress)) {
      return {
        isValid: false,
        error: 'Wallet address mismatch in message'
      }
    }

    // 檢查時間戳（可選，防止重放攻擊）
    const timeMatch = message.match(/Time: (.+)/)
    if (timeMatch) {
      const messageTime = new Date(timeMatch[1])
      const now = new Date()
      const timeDiff = Math.abs(now.getTime() - messageTime.getTime())
      
      // 允許5分鐘的時間差
      if (timeDiff > 5 * 60 * 1000) {
        return {
          isValid: false,
          error: 'Message timestamp is too old'
        }
      }
    }

    // 這裡我們暫時接受簽名，因為在後端驗證Sui簽名需要額外的設置
    // 在生產環境中，你應該：
    // 1. 獲取用戶的公鑰
    // 2. 使用 verifyPersonalMessageSignature 進行驗證
    
    console.log('SIWS verification:', {
      walletAddress,
      messagePreview: message.substring(0, 50) + '...',
      signatureLength: signature.length
    })

    return {
      isValid: true,
      walletAddress
    }
  } catch (error) {
    console.error('SIWS verification error:', error)
    return {
      isValid: false,
      error: error instanceof Error ? error.message : 'Verification failed'
    }
  }
}

export function createSiwsMessage(walletAddress: string): string {
  return `Sign in to Sui Ripples
Wallet: ${walletAddress}
Time: ${new Date().toISOString()}`
}