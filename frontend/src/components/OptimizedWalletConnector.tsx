import React, { useState, useEffect } from 'react'
import { 
  ConnectButton,
  useCurrentAccount,
  useSignPersonalMessage,
  useDisconnectWallet
} from '@mysten/dapp-kit'
import { verifyPersonalMessageSignature } from '@mysten/sui/verify'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../contexts/UserContext'
import './WalletConnector.css'

interface LoginResponse {
  success: boolean
  token?: string
  user?: {
    id: number
    wallet_address: string
    name?: string
    role: string
  }
  error?: string
}

const OptimizedWalletConnector: React.FC = () => {
  const currentAccount = useCurrentAccount()
  const { mutate: signPersonalMessage } = useSignPersonalMessage()
  const { mutate: disconnect } = useDisconnectWallet()
  const navigate = useNavigate()
  const { user, login, logout, isAdmin } = useUser()
  const [isLoading, setIsLoading] = useState(false)
  const [loginResult, setLoginResult] = useState<LoginResponse | null>(null)
  const [isAutoSigning, setIsAutoSigning] = useState(false)

  // 調試用戶狀態
  useEffect(() => {
    console.log('👤 User state changed:', user)
  }, [user])

  // 當錢包連接後自動觸發登入流程
  useEffect(() => {
    console.log('🔍 Effect triggered:', { 
      hasAccount: !!currentAccount, 
      loginSuccess: loginResult?.success, 
      isAutoSigning,
      userLoggedIn: !!user
    })
    
    if (currentAccount && !loginResult?.success && !user && !isAutoSigning) {
      console.log('🚀 Starting auto login...')
      handleAutoLogin()
    }
  }, [currentAccount])

  const handleAutoLogin = async () => {
    if (!currentAccount) return

    setIsAutoSigning(true)
    setIsLoading(true)
    
    try {
      const message = `Sign in to Sui Ripples\nWallet: ${currentAccount.address}\nTime: ${new Date().toISOString()}`
      
      signPersonalMessage(
        { message: new TextEncoder().encode(message) },
        {
          onSuccess: async (result) => {
            try {
              // 驗證簽名
              const isValid = await verifyPersonalMessageSignature(
                new TextEncoder().encode(message),
                result.signature,
                currentAccount.publicKey
              )

              if (!isValid) {
                throw new Error('Invalid signature')
              }

              // 發送到後端驗證
              const response = await fetch('http://localhost:3001/api/login', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  walletAddress: currentAccount.address,
                  message,
                  signature: result.signature
                })
              })

              const data: LoginResponse = await response.json()
              setLoginResult(data)
              
              if (data.success && data.token && data.user) {
                // 使用UserContext儲存用戶資料
                login(data.user, data.token)
                console.log('Auto-login successful:', data.user)
                
                // 如果是管理員，導向管理員頁面
                if (data.user.role === 'admin' || data.user.role === '超級管理員') {
                  navigate('/admin')
                }
              }
            } catch (error) {
              console.error('Auto-login error:', error)
              setLoginResult({
                success: false,
                error: error instanceof Error ? error.message : 'Login failed'
              })
            } finally {
              setIsLoading(false)
              setIsAutoSigning(false)
            }
          },
          onError: (error) => {
            console.error('Auto-signature error:', error)
            setLoginResult({
              success: false,
              error: 'User rejected signature or signature failed'
            })
            setIsLoading(false)
            setIsAutoSigning(false)
          }
        }
      )
    } catch (error) {
      console.error('Auto SIWS error:', error)
      setLoginResult({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
      setIsLoading(false)
      setIsAutoSigning(false)
    }
  }

  const handleLogout = () => {
    logout() // 清除UserContext
    localStorage.removeItem('sui_ripples_token')
    setLoginResult(null)
    setIsAutoSigning(false)
    disconnect()
  }

  const handleManualRetry = () => {
    setLoginResult(null)
    handleAutoLogin()
  }

  return (
    <div className="wallet-connector">
      <div className="wallet-section">
        <h2>🌊 Sui Ripples Login</h2>
        
        {!currentAccount ? (
          <div>
            <p>Connect your Sui wallet and sign in with one click</p>
            <ConnectButton />
            <p className="help-text">
              💡 After connecting, you'll be asked to sign a message to verify your identity
            </p>
          </div>
        ) : (
          <div className="wallet-info">
            <h3>Wallet Connected</h3>
            <p><strong>Address:</strong> {`${currentAccount.address.slice(0, 10)}...${currentAccount.address.slice(-8)}`}</p>
            
            {isLoading ? (
              <div className="loading-section">
                <div className="loading-spinner"></div>
                <p>🔐 Signing you in...</p>
                <p className="help-text">Please check your wallet and approve the signature request</p>
              </div>
            ) : loginResult?.success || user ? (
              <div className="login-success">
                <h4>✅ Welcome to Sui Ripples!</h4>
                <p><strong>Role:</strong> {user?.role || loginResult?.user?.role}</p>
                <p><strong>Name:</strong> {user?.name || loginResult?.user?.name || 'Not set'}</p>
                <p><strong>User ID:</strong> {user?.id || loginResult?.user?.id}</p>
                
                {(isAdmin() || (loginResult?.user?.role === 'admin' || loginResult?.user?.role === '超級管理員')) && (
                  <button onClick={() => navigate('/admin')} className="admin-button">
                    🛡️ Admin Dashboard
                  </button>
                )}
                
                <button onClick={handleLogout} className="logout-button">
                  🚪 Disconnect & Logout
                </button>
              </div>
            ) : loginResult?.error ? (
              <div className="login-error">
                <h4>❌ Login Failed</h4>
                <p>{loginResult.error}</p>
                <button onClick={handleManualRetry} className="retry-button">
                  🔄 Try Again
                </button>
                <button onClick={handleLogout} className="logout-button">
                  🚪 Disconnect
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <style>{`
        .help-text {
          font-size: 14px;
          color: #666;
          margin-top: 10px;
          font-style: italic;
        }

        .loading-section {
          text-align: center;
          padding: 20px;
          background: #f8f9fa;
          border-radius: 8px;
          margin: 15px 0;
        }

        .loading-spinner {
          width: 40px;
          height: 40px;
          border: 4px solid #f3f3f3;
          border-top: 4px solid #1976d2;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 15px;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .login-error {
          background: #ffeaea;
          padding: 15px;
          border-radius: 6px;
          border: 1px solid #f44336;
          margin-top: 15px;
        }

        .retry-button {
          background: #ff9800;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          margin-right: 10px;
          margin-top: 10px;
        }

        .retry-button:hover {
          background: #f57c00;
        }

        .admin-button {
          background: #1976d2;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          margin-right: 10px;
          margin-top: 10px;
          font-weight: bold;
        }

        .admin-button:hover {
          background: #1565c0;
        }
      `}</style>
    </div>
  )
}

export default OptimizedWalletConnector