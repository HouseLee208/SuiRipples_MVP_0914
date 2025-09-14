import React, { useState, useEffect } from 'react'
import { 
  ConnectButton,
  useCurrentAccount,
  useSignPersonalMessage,
  useDisconnectWallet
} from '@mysten/dapp-kit'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../contexts/UserContext'
import './WalletConnector.css'

const SecureWalletConnector: React.FC = () => {
  const currentAccount = useCurrentAccount()
  const { mutate: signPersonalMessage } = useSignPersonalMessage()
  const { mutate: disconnect } = useDisconnectWallet()
  const navigate = useNavigate()
  const { user, login, logout, isAdmin, isKOL } = useUser()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loginResult, setLoginResult] = useState<any>(null)

  // 當錢包連接後自動觸發登入流程
  useEffect(() => {
    if (currentAccount && !user && !isLoading) {
      handleSecureLogin()
    }
  }, [currentAccount, user])

  const handleSecureLogin = async () => {
    if (!currentAccount || isLoading) return

    setIsLoading(true)
    setError(null)
    
    try {
      console.log('🔐 Starting secure SIWS login for:', currentAccount.address)
      
      // 第一步：請求挑戰
      const challengeResponse = await fetch(`http://localhost:3001/api/auth/challenge?walletAddress=${currentAccount.address}`, {
        credentials: 'include' // 重要：包含cookies
      })
      
      if (!challengeResponse.ok) {
        throw new Error('Failed to get challenge')
      }
      
      const challengeData = await challengeResponse.json()
      
      if (!challengeData.success) {
        throw new Error(challengeData.error || 'Challenge failed')
      }
      
      console.log('✅ Challenge received')
      
      // 第二步：簽名挑戰
      const challengeMessage = challengeData.challenge
      
      signPersonalMessage(
        { message: new TextEncoder().encode(challengeMessage) },
        {
          onSuccess: async (signResult) => {
            try {
              console.log('✅ Message signed, verifying...')
              
              // 第三步：驗證簽名
              const verifyResponse = await fetch('http://localhost:3001/api/auth/verify', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                credentials: 'include', // 重要：包含cookies
                body: JSON.stringify({
                  walletAddress: currentAccount.address,
                  signature: signResult.signature
                })
              })
              
              if (!verifyResponse.ok) {
                throw new Error('Verification failed')
              }
              
              const verifyData = await verifyResponse.json()
              
              if (!verifyData.success) {
                throw new Error(verifyData.error || 'Verification failed')
              }
              
              console.log('✅ Verification successful:', verifyData)
              
              // 更新用戶狀態
              if (verifyData.user) {
                login(verifyData.user, 'session-token') // session-based，不需要實際token
                setLoginResult(verifyData)
                
                // 如果是管理員，自動導向管理員頁面
                if (verifyData.isAdmin) {
                  console.log('🛡️ Admin detected, navigating to admin dashboard')
                  navigate('/admin')
                }
              }
              
            } catch (verifyError) {
              console.error('Verification error:', verifyError)
              setError(verifyError instanceof Error ? verifyError.message : 'Verification failed')
            } finally {
              setIsLoading(false)
            }
          },
          onError: (signError) => {
            console.error('Signing error:', signError)
            setError('User rejected signature or signing failed')
            setIsLoading(false)
          }
        }
      )
      
    } catch (error) {
      console.error('Secure login error:', error)
      setError(error instanceof Error ? error.message : 'Login failed')
      setIsLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      // 呼叫後端登出API
      await fetch('http://localhost:3001/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      })
      
      // 清除前端狀態
      logout()
      setLoginResult(null)
      setError(null)
      
      // 斷開錢包連接
      disconnect()
      
      console.log('✅ Logout successful')
      
    } catch (error) {
      console.error('Logout error:', error)
      // 即使後端登出失敗，也要清除前端狀態
      logout()
      setLoginResult(null)
      disconnect()
    }
  }

  const handleRetry = () => {
    setError(null)
    setLoginResult(null)
    handleSecureLogin()
  }

  return (
    <div className="wallet-connector">
      <div className="wallet-section">
        <h2>🔐 Secure Sui Ripples Login</h2>
        
        {!currentAccount ? (
          <div>
            <p>Connect your Sui wallet for secure authentication</p>
            <ConnectButton />
            <p className="help-text">
              🛡️ Using session-based authentication for maximum security
            </p>
          </div>
        ) : (
          <div className="wallet-info">
            <h3>Wallet Connected</h3>
            <p><strong>Address:</strong> {`${currentAccount.address.slice(0, 10)}...${currentAccount.address.slice(-8)}`}</p>
            
            {isLoading ? (
              <div className="loading-section">
                <div className="loading-spinner"></div>
                <p>🔐 Authenticating securely...</p>
                <p className="help-text">Please check your wallet and approve the signature request</p>
              </div>
            ) : user ? (
              <div className="login-success">
                <h4>✅ Secure Login Successful!</h4>
                <p><strong>Role:</strong> {user.role}</p>
                <p><strong>Name:</strong> {user.name || 'Not set'}</p>
                <p><strong>User ID:</strong> {user.id}</p>
                <div className="security-info">
                  <p>🔒 <strong>Session-based authentication active</strong></p>
                  <p>✅ No sensitive data stored locally</p>
                </div>
                
                {isAdmin() && (
                  <button onClick={() => navigate('/admin')} className="admin-button">
                    🛡️ Admin Dashboard
                  </button>
                )}
                
                {isKOL() && (
                  <div>
                    <button onClick={() => navigate('/kol/collections')} className="kol-button">
                      🎨 KOL Collection 管理
                    </button>
                    <button onClick={() => navigate('/kol/tasks')} className="kol-task-button">
                      🎯 KOL 任務管理
                    </button>
                  </div>
                )}
                
                <button onClick={() => navigate('/tasks')} className="tasks-button">
                  🎯 任務牆
                </button>
                
                <button onClick={() => navigate('/marketplace')} className="marketplace-button">
                  🛒 NFT 市場
                </button>
                
                <button onClick={() => navigate('/my-nfts')} className="mynft-button">
                  👤 我的NFT
                </button>
                
                <button onClick={handleLogout} className="logout-button">
                  🚪 Secure Logout
                </button>
              </div>
            ) : error ? (
              <div className="login-error">
                <h4>❌ Authentication Failed</h4>
                <p>{error}</p>
                <button onClick={handleRetry} className="retry-button">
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

      <div style={{
        marginTop: '20px',
        padding: '15px',
        background: '#e8f5e8',
        borderRadius: '8px',
        border: '1px solid #4caf50'
      }}>
        <h4>🔐 Security Features Active</h4>
        <ul style={{ fontSize: '13px', color: '#2e7d32', paddingLeft: '20px', margin: '10px 0' }}>
          <li>✅ Session-based authentication</li>
          <li>✅ Challenge-response protocol</li>
          <li>✅ No localStorage token storage</li>
          <li>✅ Automatic session expiry (24 hours)</li>
          <li>✅ CSRF protection</li>
        </ul>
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

        .security-info {
          background: #e8f5e8;
          padding: 10px;
          border-radius: 6px;
          margin: 10px 0;
          border: 1px solid #4caf50;
        }

        .security-info p {
          margin: 5px 0;
          font-size: 13px;
          color: #2e7d32;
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

        .kol-button {
          background: #9c27b0;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          margin-right: 10px;
          margin-top: 10px;
          font-weight: bold;
        }

        .kol-button:hover {
          background: #7b1fa2;
        }

        .kol-task-button {
          background: #4caf50;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          margin-right: 10px;
          margin-top: 10px;
          font-weight: bold;
        }

        .kol-task-button:hover {
          background: #45a049;
        }

        .tasks-button {
          background: #2196f3;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          margin-right: 10px;
          margin-top: 10px;
          font-weight: bold;
        }

        .tasks-button:hover {
          background: #1976d2;
        }

        .marketplace-button {
          background: #ff9800;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          margin-right: 10px;
          margin-top: 10px;
          font-weight: bold;
        }

        .marketplace-button:hover {
          background: #f57c00;
        }

        .mynft-button {
          background: #17a2b8;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          margin-right: 10px;
          margin-top: 10px;
          font-weight: bold;
        }

        .mynft-button:hover {
          background: #138496;
        }

        .logout-button {
          background: #666;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          margin-top: 10px;
        }

        .logout-button:hover {
          background: #555;
        }
      `}</style>
    </div>
  )
}

export default SecureWalletConnector