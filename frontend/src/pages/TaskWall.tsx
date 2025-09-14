import React, { useState, useEffect } from 'react'
import { useUser } from '../contexts/UserContext'
import { useCurrentAccount, useSignAndExecuteTransaction } from '@mysten/dapp-kit'
import { Transaction } from '@mysten/sui/transactions'
import { CONTRACT_CONFIG } from '../config/contract'

interface Task {
  id: string
  title: string
  description: string
  kol_wallet: string
  youtube_url: string
  video_title: string
  channel_title: string
  verification_options: {
    like: boolean
    comment: boolean
    subscribe: boolean
  }
  reward_points: number
  max_participants?: number
  total_participants: number
  completed_participants: number
  participation_rate?: number
  expires_at: string
  task_url: string
}

interface UserParticipation {
  status: string
  verification_results: {
    like: boolean
    comment: boolean
    subscribe: boolean
  }
  points_earned: number
  verification_time: string
}

const TaskWall: React.FC = () => {
  const { user } = useUser()
  const currentAccount = useCurrentAccount()
  const { mutate: signAndExecuteTransaction } = useSignAndExecuteTransaction()
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [userNFTs, setUserNFTs] = useState<any[]>([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [participatingTask, setParticipatingTask] = useState<string | null>(null)
  const [nftOwnership, setNftOwnership] = useState<Record<string, boolean>>({})
  const [oauthStatus, setOauthStatus] = useState<Record<string, any>>({})

  useEffect(() => {
    if (user) {
      fetchAvailableTasks()
    }
  }, [user])

  useEffect(() => {
    if (currentAccount) {
      fetchUserNFTs()
    }
  }, [currentAccount])

  const fetchAvailableTasks = async () => {
    try {
      setLoading(true)
      const response = await fetch('http://localhost:3001/api/tasks/available', {
        credentials: 'include'
      })

      if (response.ok) {
        const data = await response.json()
        const tasksData = data.data || []
        setTasks(tasksData)

        // 檢查每個任務的 NFT 擁有權和 OAuth 狀態
        if (user?.wallet_address && tasksData.length > 0) {
          checkNFTOwnership(tasksData)
          checkOAuthStatus(tasksData)
        }
      } else {
        setError('無法獲取可用任務')
      }
    } catch (err) {
      setError('網路錯誤，請稍後再試')
    } finally {
      setLoading(false)
    }
  }

  // 檢查用戶對每個任務的 NFT 擁有權
  const checkNFTOwnership = async (tasks: Task[]) => {
    if (!user?.wallet_address) return

    const ownershipChecks: Record<string, boolean> = {}

    for (const task of tasks) {
      try {
        const response = await fetch(
          `http://localhost:3001/api/nft/ownership/${task.kol_wallet}?userWallet=${user.wallet_address}`,
          { credentials: 'include' }
        )

        if (response.ok) {
          const data = await response.json()
          ownershipChecks[task.id] = data.hasNFT
          console.log(`NFT ownership for task ${task.title}: ${data.hasNFT}`)
        } else {
          ownershipChecks[task.id] = false
        }
      } catch (error) {
        console.error('Error checking NFT ownership:', error)
        ownershipChecks[task.id] = false
      }
    }

    setNftOwnership(ownershipChecks)
  }

  // 檢查用戶對每個任務的 OAuth 完成狀態
  const checkOAuthStatus = async (tasks: Task[]) => {
    if (!user?.wallet_address) return

    const statusChecks: Record<string, any> = {}

    for (const task of tasks) {
      try {
        const response = await fetch(
          `http://localhost:3001/api/tasks/${task.id}/oauth-status`,
          { credentials: 'include' }
        )

        if (response.ok) {
          const data = await response.json()
          statusChecks[task.id] = data.data
          console.log(`OAuth status for task ${task.title}: completed=${data.data.hasCompletedOAuth}, canMint=${data.data.canMintToken}`)
        } else {
          console.log(`OAuth status check failed for task ${task.title}: ${response.status}`)
          statusChecks[task.id] = { hasCompletedOAuth: false, canMintToken: false }
        }
      } catch (error) {
        console.error('Error checking OAuth status:', error)
        statusChecks[task.id] = { hasCompletedOAuth: false, canMintToken: false }
      }
    }

    setOauthStatus(statusChecks)
    console.log('Final OAuth status state:', statusChecks)
  }

  // 獲取用戶的 MembershipNFT
  const fetchUserNFTs = async () => {
    if (!currentAccount) return

    try {
      const response = await fetch('https://fullnode.devnet.sui.io/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'suix_getOwnedObjects',
          params: [
            currentAccount.address,
            {
              filter: { StructType: `${CONTRACT_CONFIG.packageId}::membership_nft::MembershipNFT` },
              options: { showContent: true }
            }
          ]
        })
      })

      const data = await response.json()
      setUserNFTs(data.result?.data || [])
      console.log('用戶 NFT:', data.result?.data)
    } catch (error) {
      console.error('獲取用戶 NFT 失敗:', error)
    }
  }

  // 處理 TaskAuthToken 鑄造
  const handleMintTaskAuthToken = async (data: any) => {
    console.log('🎯 開始鑄造 TaskAuthToken，資料:', data)
    try {
      if (!currentAccount) {
        console.error('❌ 用戶未連接錢包')
        setError('請先連接錢包')
        return
      }

      if (!signAndExecuteTransaction) {
        console.error('❌ signAndExecuteTransaction 不可用')
        setError('錢包功能不可用')
        return
      }

      console.log('✅ 錢包已連接，開始鑄造...')
      setSuccess('開始鑄造 TaskAuthToken...')

      // 找到對應 KOL 的 NFT
      const kolNFT = userNFTs.find(nft =>
        nft.data?.content?.fields?.kol_address === data.kolAddress
      )

      if (!kolNFT) {
        setError(`找不到 KOL ${data.kolAddress} 的 NFT，無法鑄造授權 Token`)
        return
      }

      console.log('找到匹配的 NFT:', kolNFT)

      // 構建交易
      const transaction = new Transaction()
      transaction.moveCall({
        target: `${CONTRACT_CONFIG.packageId}::membership_nft::public_submit_task_auth`,
        arguments: [
          transaction.object(kolNFT.data.objectId), // member_nft
          transaction.pure.address(data.kolAddress), // kol_address
          transaction.pure.string(data.taskId)       // task_id
        ]
      })

      console.log('提交 TaskAuthToken 鑄造交易...')

      // 執行交易
      signAndExecuteTransaction(
        { transaction },
        {
          onSuccess: (result) => {
            console.log('🎉 TaskAuthToken 鑄造成功!', result)
            setSuccess(`🎉 TaskAuthToken 鑄造成功！\n已發送給 KOL: ${data.kolAddress}`)
          },
          onError: (error) => {
            console.error('TaskAuthToken 鑄造失敗:', error)
            setError(`TaskAuthToken 鑄造失敗: ${error.message}`)
          }
        }
      )

    } catch (error) {
      console.error('TaskAuthToken 鑄造過程出錯:', error)
      setError(`TaskAuthToken 鑄造失敗: ${error instanceof Error ? error.message : '未知錯誤'}`)
    }
  }

  const startTaskVerification = async (taskId: string) => {
    if (!user?.wallet_address) {
      setError('請先登入')
      return
    }

    try {
      setParticipatingTask(taskId)
      const response = await fetch(
        `http://localhost:3001/api/tasks/${taskId}/start-verification?userWallet=${user.wallet_address}`,
        {
          method: 'GET',
          credentials: 'include'
        }
      )

      if (response.ok) {
        const data = await response.json()
        console.log('Received OAuth URL:', data.authUrl)

        // 開啟新視窗進行 OAuth 驗證
        const authWindow = window.open(
          data.authUrl,
          'youtube_auth',
          'width=600,height=600,scrollbars=yes,resizable=yes'
        )

        // 使用 PostMessage API 監聽 OAuth 完成
        const messageHandler = (event: MessageEvent) => {
          // 檢查來源安全性
          if (event.origin !== 'http://localhost:3001') return

          if (event.data.type === 'OAUTH_COMPLETE') {
            window.removeEventListener('message', messageHandler)
            authWindow?.close()
            setParticipatingTask(null)

            if (event.data.success) {
              setSuccess('✅ 驗證完成！任務參與成功')
              fetchAvailableTasks() // 重新獲取任務列表以更新狀態
              // 重新檢查 OAuth 狀態
              if (tasks.length > 0) {
                checkOAuthStatus(tasks)
              }
            } else {
              setError(`驗證失敗：${event.data.error || '未知錯誤'}`)
            }
          } else if (event.data.type === 'MINT_TASK_AUTH_TOKEN') {
            // 處理 TaskAuthToken 鑄造請求
            handleMintTaskAuthToken(event.data)
          }
        }

        window.addEventListener('message', messageHandler)

        // 備用方案：使用 focus 事件監聽（避免 COOP 問題）
        const focusHandler = () => {
          // 延遲檢查，讓用戶有時間完成授權
          setTimeout(() => {
            try {
              if (authWindow?.closed) {
                window.removeEventListener('focus', focusHandler)
                window.removeEventListener('message', messageHandler)
                setParticipatingTask(null)
                fetchAvailableTasks()
              }
            } catch (e) {
              // 忽略 COOP 錯誤
            }
          }, 1000)
        }

        window.addEventListener('focus', focusHandler)

      } else {
        const errorData = await response.json()
        if (errorData.needsNFT) {
          setError(`您需要擁有 KOL 的 NFT 才能參與此任務。請前往 marketplace 購買 ${errorData.kolWallet} 的 NFT。`)
        } else {
          setError(errorData.error || '無法啟動驗證流程')
        }
        setParticipatingTask(null)
      }
    } catch (err) {
      setError('網路錯誤，請稍後再試')
      setParticipatingTask(null)
    }
  }

  const getStatusColor = (participationRate?: number) => {
    if (!participationRate) return '#28a745'
    if (participationRate < 50) return '#28a745'
    if (participationRate < 80) return '#ffc107'
    return '#dc3545'
  }

  const getStatusText = (participationRate?: number) => {
    if (!participationRate) return '開放參與'
    if (participationRate < 50) return '參與度低'
    if (participationRate < 80) return '參與度中'
    return '即將額滿'
  }

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>請先登入</h2>
        <p>您需要先連接錢包並登入才能參與任務</p>
      </div>
    )
  }

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ marginBottom: '30px', textAlign: 'center' }}>
        <h1>🎯 任務牆</h1>
        <p>發現並參與 KOL 的 YouTube 互動任務，獲取獎勵積分</p>
      </header>

      {error && (
        <div style={{
          background: '#fee',
          color: '#c33',
          padding: '10px',
          borderRadius: '5px',
          marginBottom: '20px',
          border: '1px solid #fcc'
        }}>
          {error}
          <button
            onClick={() => setError('')}
            style={{ float: 'right', background: 'none', border: 'none', color: '#c33', cursor: 'pointer' }}
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div style={{
          background: '#efe',
          color: '#363',
          padding: '10px',
          borderRadius: '5px',
          marginBottom: '20px',
          border: '1px solid #cfc'
        }}>
          {success}
          <button
            onClick={() => setSuccess('')}
            style={{ float: 'right', background: 'none', border: 'none', color: '#363', cursor: 'pointer' }}
          >
            ×
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <p>正在載入可用任務...</p>
        </div>
      ) : tasks.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <h3>暫無可用任務</h3>
          <p>目前沒有您可以參與的任務，請稍後再來看看！</p>
        </div>
      ) : (
        <div>
          <div style={{ marginBottom: '20px' }}>
            <h2>可用任務 ({tasks.length})</h2>
            <p style={{ color: '#666' }}>
              點擊「開始驗證」按鈕，系統將引導您完成 YouTube 互動並自動驗證
            </p>
          </div>

          <div style={{ display: 'grid', gap: '24px' }}>
            {tasks.map((task) => (
              <div
                key={task.id}
                style={{
                  background: '#fff',
                  border: '1px solid #e0e0e0',
                  borderRadius: '12px',
                  padding: '24px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                  transition: 'box-shadow 0.3s ease'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ margin: '0 0 8px 0', color: '#333', fontSize: '20px' }}>
                      {task.title}
                    </h3>
                    <p style={{ color: '#666', margin: '0 0 12px 0' }}>
                      {task.description}
                    </p>
                    <p style={{ color: '#888', fontSize: '14px', margin: 0 }}>
                      來自 KOL: {task.kol_wallet.slice(0, 8)}...{task.kol_wallet.slice(-6)}
                    </p>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        background: getStatusColor(task.participation_rate),
                        color: 'white',
                        padding: '6px 12px',
                        borderRadius: '16px',
                        fontSize: '12px',
                        fontWeight: 'bold',
                        marginBottom: '8px'
                      }}
                    >
                      {getStatusText(task.participation_rate)}
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#007bff' }}>
                      {task.reward_points} 積分
                    </div>
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <div style={{
                    background: '#f8f9fa',
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid #e9ecef'
                  }}>
                    <strong style={{ color: '#495057' }}>📺 YouTube 影片：</strong>
                    <div style={{ marginTop: '8px' }}>
                      <a
                        href={task.youtube_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: '#007bff',
                          textDecoration: 'none',
                          fontWeight: '500'
                        }}
                      >
                        {task.video_title || task.youtube_url}
                      </a>
                      {task.channel_title && (
                        <div style={{ color: '#666', fontSize: '14px', marginTop: '4px' }}>
                          頻道：{task.channel_title}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '20px' }}>
                  <div>
                    <strong style={{ display: 'block', marginBottom: '8px', color: '#495057' }}>
                      📋 需要完成的互動：
                    </strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {task.verification_options.like && (
                        <span style={{
                          background: '#e3f2fd',
                          color: '#1976d2',
                          padding: '4px 10px',
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: '500'
                        }}>
                          👍 按讚
                        </span>
                      )}
                      {task.verification_options.comment && (
                        <span style={{
                          background: '#e8f5e8',
                          color: '#2e7d32',
                          padding: '4px 10px',
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: '500'
                        }}>
                          💬 留言
                        </span>
                      )}
                      {task.verification_options.subscribe && (
                        <span style={{
                          background: '#fff3e0',
                          color: '#f57c00',
                          padding: '4px 10px',
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: '500'
                        }}>
                          🔔 訂閱
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <strong style={{ display: 'block', marginBottom: '8px', color: '#495057' }}>
                      📊 參與統計：
                    </strong>
                    <div style={{ fontSize: '14px', color: '#666' }}>
                      已完成：{task.completed_participants} 人<br />
                      總參與：{task.total_participants} 人
                      {task.max_participants && (
                        <span> / {task.max_participants} 人限制</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <strong style={{ display: 'block', marginBottom: '8px', color: '#495057' }}>
                      ⏰ 截止時間：
                    </strong>
                    <div style={{ fontSize: '14px', color: '#666' }}>
                      {new Date(task.expires_at).toLocaleDateString()} <br />
                      {new Date(task.expires_at).toLocaleTimeString()}
                    </div>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #e9ecef', paddingTop: '16px' }}>
                  {nftOwnership[task.id] === undefined || oauthStatus[task.id] === undefined ? (
                    // NFT 擁有權或 OAuth 狀態檢查中
                    <button
                      disabled={true}
                      style={{
                        background: '#6c757d',
                        color: 'white',
                        border: 'none',
                        padding: '12px 24px',
                        borderRadius: '6px',
                        cursor: 'not-allowed',
                        fontSize: '16px',
                        fontWeight: 'bold',
                        width: '100%',
                        transition: 'background-color 0.3s ease'
                      }}
                    >
                      🔍 檢查狀態中...
                    </button>
                  ) : !nftOwnership[task.id] ? (
                    // 沒有 NFT，不能參與
                    <div>
                      <button
                        disabled={true}
                        style={{
                          background: '#dc3545',
                          color: 'white',
                          border: 'none',
                          padding: '12px 24px',
                          borderRadius: '6px',
                          cursor: 'not-allowed',
                          fontSize: '16px',
                          fontWeight: 'bold',
                          width: '100%',
                          transition: 'background-color 0.3s ease',
                          marginBottom: '8px'
                        }}
                      >
                        🚫 需要擁有 KOL NFT
                      </button>
                      <div style={{
                        padding: '8px 12px',
                        background: '#fff3cd',
                        border: '1px solid #ffeaa7',
                        borderRadius: '4px',
                        fontSize: '14px',
                        color: '#856404',
                        textAlign: 'center'
                      }}>
                        請前往 <a href="/marketplace" style={{ color: '#0066cc', textDecoration: 'none' }}>Marketplace</a> 購買該 KOL 的 NFT
                      </div>
                    </div>
                  ) : oauthStatus[task.id]?.canMintToken ? (
                    // OAuth 已完成，可以鑄造 Token
                    <button
                      onClick={() => handleMintTaskAuthToken({
                        taskId: task.id,
                        kolAddress: task.kol_wallet,
                        userWallet: user?.wallet_address
                      })}
                      style={{
                        background: '#007bff',
                        color: 'white',
                        border: 'none',
                        padding: '12px 24px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '16px',
                        fontWeight: 'bold',
                        width: '100%',
                        transition: 'background-color 0.3s ease'
                      }}
                    >
                      🎯 鑄造 TaskAuthToken
                    </button>
                  ) : (
                    // 擁有 NFT，可以開始驗證
                    <button
                      onClick={() => startTaskVerification(task.id)}
                      disabled={participatingTask === task.id}
                      style={{
                        background: participatingTask === task.id ? '#6c757d' : '#28a745',
                        color: 'white',
                        border: 'none',
                        padding: '12px 24px',
                        borderRadius: '6px',
                        cursor: participatingTask === task.id ? 'not-allowed' : 'pointer',
                        fontSize: '16px',
                        fontWeight: 'bold',
                        width: '100%',
                        transition: 'background-color 0.3s ease'
                      }}
                    >
                      {participatingTask === task.id ? '正在處理...' : '🚀 開始驗證'}
                    </button>
                  )}

                  {/* 顯示 OAuth 狀態資訊 */}
                  {oauthStatus[task.id]?.hasCompletedOAuth && (
                    <div style={{
                      marginTop: '8px',
                      padding: '8px 12px',
                      background: '#d4edda',
                      border: '1px solid #c3e6cb',
                      borderRadius: '4px',
                      fontSize: '14px',
                      color: '#155724',
                      textAlign: 'center'
                    }}>
                      ✅ OAuth 驗證已完成，獲得 {oauthStatus[task.id].pointsEarned} 積分
                    </div>
                  )}

                  <div style={{
                    marginTop: '12px',
                    padding: '12px',
                    background: '#f8f9fa',
                    borderRadius: '6px',
                    fontSize: '14px',
                    color: '#495057'
                  }}>
                    <strong>💡 操作說明：</strong>
                    <ol style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
                      <li>點擊「開始驗證」按鈕</li>
                      <li>在新視窗中登入 Google 帳號並授權</li>
                      <li>前往 YouTube 完成所需的互動</li>
                      <li>關閉授權視窗，系統將自動驗證並發放獎勵</li>
                    </ol>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default TaskWall