import React, { useState } from 'react'
import { 
  ConnectButton,
  useCurrentAccount,
  useSignAndExecuteTransaction,
  useSuiClient,
  useSignPersonalMessage
} from '@mysten/dapp-kit'
import { verifyPersonalMessageSignature } from '@mysten/sui/verify'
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

const WalletConnector: React.FC = () => {
  const currentAccount = useCurrentAccount()
  const suiClient = useSuiClient()
  const { mutate: signPersonalMessage } = useSignPersonalMessage()
  const [isLoading, setIsLoading] = useState(false)
  const [loginResult, setLoginResult] = useState<LoginResponse | null>(null)

  const handleSisuLogin = async () => {
    if (!currentAccount) return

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
              
              if (data.success && data.token) {
                localStorage.setItem('sui_ripples_token', data.token)
                console.log('Login successful:', data.user)
              }
            } catch (error) {
              console.error('Login error:', error)
              setLoginResult({
                success: false,
                error: error instanceof Error ? error.message : 'Login failed'
              })
            } finally {
              setIsLoading(false)
            }
          },
          onError: (error) => {
            console.error('Signature error:', error)
            setLoginResult({
              success: false,
              error: 'Failed to sign message'
            })
            setIsLoading(false)
          }
        }
      )
    } catch (error) {
      console.error('SIWS error:', error)
      setLoginResult({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
      setIsLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('sui_ripples_token')
    setLoginResult(null)
  }

  return (
    <div className="wallet-connector">
      <div className="wallet-section">
        <h2>Sui Ripples - Wallet Connection</h2>
        
        {!currentAccount ? (
          <div>
            <p>Connect your Sui wallet to get started</p>
            <ConnectButton />
          </div>
        ) : (
          <div className="wallet-info">
            <h3>Wallet Connected</h3>
            <p><strong>Address:</strong> {currentAccount.address}</p>
            
            <div className="login-section">
              {!loginResult?.success ? (
                <button 
                  onClick={handleSisuLogin}
                  disabled={isLoading}
                  className="siws-button"
                >
                  {isLoading ? 'Signing In...' : 'Sign In with Sui (SIWS)'}
                </button>
              ) : (
                <div className="login-success">
                  <h4>✅ Login Successful!</h4>
                  <p><strong>Role:</strong> {loginResult.user?.role}</p>
                  <p><strong>Name:</strong> {loginResult.user?.name || 'Not set'}</p>
                  <button onClick={handleLogout} className="logout-button">
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 顯示登入結果 */}
      {loginResult && (
        <div className={`login-result ${loginResult.success ? 'success' : 'error'}`}>
          <h4>Login Result:</h4>
          {loginResult.success ? (
            <div>
              <p>✅ Successfully authenticated!</p>
              {loginResult.user && (
                <div>
                  <p>User ID: {loginResult.user.id}</p>
                  <p>Role: {loginResult.user.role}</p>
                </div>
              )}
            </div>
          ) : (
            <p>❌ {loginResult.error}</p>
          )}
        </div>
      )}
    </div>
  )
}

export default WalletConnector