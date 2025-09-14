import React, { useState, useEffect } from 'react'
import { useUser } from '../contexts/UserContext'
import { useSignAndExecuteTransaction, useCurrentAccount } from '@mysten/dapp-kit'
import { Transaction } from '@mysten/sui/transactions'
import { CONTRACT_CONFIG } from '../config/contract'

// 🖼️ Google Drive 圖片URL轉換工具
const convertGoogleDriveUrl = (url: string): string => {
  if (!url) return url
  
  // 檢查是否是Google Drive分享鏈接
  const driveViewMatch = url.match(/https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)\/view/)
  if (driveViewMatch) {
    const fileId = driveViewMatch[1]
    return `https://drive.google.com/uc?export=view&id=${fileId}`
  }
  
  // 如果已經是直接鏈接格式，直接返回
  return url
}

// Collection ID 管理系統
const getStorageKey = (walletAddress: string) => `sui_kol_collections_${walletAddress}`

// 存儲/獲取該KOL的Collection IDs
const saveCollectionId = (walletAddress: string, collectionId: string, collectionData: any) => {
  const key = getStorageKey(walletAddress)
  const existing = JSON.parse(localStorage.getItem(key) || '{}')
  existing[collectionId] = {
    ...collectionData,
    savedAt: Date.now()
  }
  localStorage.setItem(key, JSON.stringify(existing))
  console.log('💾 Saved Collection ID:', collectionId, 'for wallet:', walletAddress.slice(0, 8) + '...')
}

const getStoredCollectionIds = (walletAddress: string): string[] => {
  const key = getStorageKey(walletAddress)
  const stored = JSON.parse(localStorage.getItem(key) || '{}')
  return Object.keys(stored)
}

const getStoredCollectionData = (walletAddress: string, collectionId: string) => {
  const key = getStorageKey(walletAddress)
  const stored = JSON.parse(localStorage.getItem(key) || '{}')
  return stored[collectionId]
}

interface Collection {
  id: string
  name: string
  symbol: string
  description: string
  max_supply?: number
  current_supply: number
  price_sui: string
  kol_name: string
  kol_wallet: string
  total_revenue: string
  created_at: string
}

interface Stats {
  total_collections: number
  total_nfts_minted: number
  total_revenue_sui: string
  total_kol_revenue_sui: string
}

const KOLCollectionManager: React.FC = () => {
  const { user, isKOL } = useUser()
  const { mutate: signAndExecuteTransaction } = useSignAndExecuteTransaction()
  const currentAccount = useCurrentAccount()
  const [collections, setCollections] = useState<Collection[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>('')

  // 新建Collection表單狀態
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [createForm, setCreateForm] = useState({
    name: '',
    symbol: '',
    description: '',
    max_supply: '',
    price_sui: '1.0',
    image_url: ''
  })
  const [creating, setCreating] = useState(false)
  
  // KOL註冊狀態
  const [isRegistering, setIsRegistering] = useState(false)
  const [isKOLRegistered, setIsKOLRegistered] = useState(false)

  // Task approval states
  const [taskAuthTokens, setTaskAuthTokens] = useState([])
  const [showTaskApproval, setShowTaskApproval] = useState(false)
  const [approvalForm, setApprovalForm] = useState({
    taskAuthTokenId: '',
    memberNftId: '',
    taskId: 'demo-task-001',
    taskUrl: 'https://youtube.com/watch?v=demo',
    isLiked: false,
    isCommented: false,
    isSubscribed: false,
    rewardPoints: '100'
  })
  const [approvingTask, setApprovingTask] = useState(false)

  useEffect(() => {
    if (user && currentAccount) {
      checkKOLRegistration()
      if (isKOL()) {
        fetchCollections()
      }
    }
  }, [user, currentAccount])

  // 檢查區塊鏈上是否真的擁有KOLCap
  const checkKOLRegistration = async () => {
    try {
      if (!currentAccount) return
      
      console.log('🔍 檢查 KOL 註冊狀態...')
      console.log('   - 合約地址:', CONTRACT_CONFIG.packageId)
      console.log('   - KOL 錢包地址:', currentAccount.address)
      
      const response = await fetch(
        `https://fullnode.devnet.sui.io/`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'suix_getOwnedObjects',
            params: [
              currentAccount.address,
              {
                filter: {
                  StructType: `${CONTRACT_CONFIG.packageId}::membership_nft::KOLCap`
                },
                options: {
                  showContent: true
                }
              }
            ]
          })
        }
      )
      
      const data = await response.json()
      console.log('🔍 區塊鏈查詢結果:', data)
      
      const hasKOLCap = data.result?.data?.length > 0
      setIsKOLRegistered(hasKOLCap)
      console.log('🔍 KOL registration check:', hasKOLCap ? 'Registered' : 'Not registered')
      
      if (hasKOLCap) {
        console.log('✅ 找到 KOLCap 物件:', data.result.data)
      } else {
        console.log('❌ 在新合約中未找到 KOLCap 物件')
      }
      
    } catch (error) {
      console.error('Error checking KOL registration:', error)
      setIsKOLRegistered(false)
    }
  }

  // 當 collections 變更時，重新計算統計資料
  useEffect(() => {
    fetchStats()
  }, [collections])

  const fetchCollections = async () => {
    try {
      if (!currentAccount) {
        console.log('No wallet connected, skipping collections fetch')
        return
      }

      console.log('🔍 NEW CONTRACT - 使用Collection ID精確查詢方法 (已清除舊合約資料)...')
      console.log('   - 合約地址:', CONTRACT_CONFIG.packageId)
      console.log('   - KOL 錢包地址:', currentAccount.address)
      
      // 獲取該錢包存儲的Collection IDs
      const storedCollectionIds = getStoredCollectionIds(currentAccount.address)
      console.log('💾 找到已存儲的Collection IDs:', storedCollectionIds)
      
      // 已知的Collection (從之前的交易中獲得) - 新合約的Collections
      const knownCollections = ['0x71f3c57c5f65325f14bf64b88769fe632888b0604c2c0e0c68773dcaaabf6287'] // House Demo Day Collection
      console.log('🏠 已知Collections (測試):', knownCollections)
      
      // 合併已知和存儲的Collection IDs
      const allCollectionIds = [...new Set([...storedCollectionIds, ...knownCollections])]
      console.log('📋 要查詢的Collection IDs:', allCollectionIds)
      
      if (allCollectionIds.length === 0) {
        console.log('❌ 沒有可查詢的Collection IDs')
        setCollections([])
        return
      }

      // 使用 sui_getObject 精確查詢每個Collection
      const collectionPromises = allCollectionIds.map(async (collectionId) => {
        try {
          const response = await fetch(
            `https://fullnode.devnet.sui.io/`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                jsonrpc: '2.0',
                id: 1,
                method: 'sui_getObject',
                params: [
                  collectionId,
                  {
                    showContent: true,
                    showType: true
                  }
                ]
              })
            }
          )

          const data = await response.json()
          console.log(`🔍 Collection ${collectionId.slice(0, 8)}... 查詢結果:`, data)
          
          if (data.result && data.result.data) {
            const fields = data.result.data.content?.fields || {}
            
            // 確認這個Collection屬於當前KOL
            if (fields.kol_address !== currentAccount.address) {
              console.log(`⚠️ Collection ${collectionId.slice(0, 8)}... 不屬於當前KOL (${fields.kol_address} vs ${currentAccount.address})`)
              return null
            }
            
            const price = (fields.price || 0) / 1_000_000_000 // MIST to SUI
            const mintedCount = fields.minted_count || 0
            const totalRevenue = mintedCount * price * 0.85 // 85% 給 KOL
            
            const rawImageUrl = fields.image_url?.fields?.url || fields.image_url || ''
            
            const collection = {
              id: collectionId,
              name: fields.name || 'Unknown',
              symbol: fields.symbol || 'UNK', 
              description: fields.description || '',
              price: price,
              price_sui: price.toString(),
              max_supply: fields.max_supply || 0,
              minted_count: mintedCount,
              current_supply: mintedCount,
              total_revenue: totalRevenue.toString(),
              is_active: fields.is_active || false,
              image_url: convertGoogleDriveUrl(rawImageUrl),
              member_benefits: fields.member_benefits || '',
              kol_address: fields.kol_address || '',
              kol_name: '', // 前端期待的欄位
              kol_wallet: fields.kol_address || '',
              created_at: new Date().toISOString()
            }
            
            // 保存到本地存儲
            saveCollectionId(currentAccount.address, collectionId, {
              name: collection.name,
              symbol: collection.symbol
            })
            
            return collection
          } else {
            console.log(`❌ Collection ${collectionId.slice(0, 8)}... 查詢失敗或不存在`)
            return null
          }
        } catch (error) {
          console.error(`❌ 查詢Collection ${collectionId.slice(0, 8)}... 時發生錯誤:`, error)
          return null
        }
      })

      const results = await Promise.all(collectionPromises)
      const validCollections = results.filter(col => col !== null)
      
      console.log(`✅ 成功載入 ${validCollections.length} 個Collections:`, validCollections)
      setCollections(validCollections)
      
    } catch (err) {
      setError('載入Collection清單失敗')
      console.error('Fetch collections error:', err)
      setCollections([])
    }
  }

  const fetchStats = async () => {
    try {
      // 基於 collections 數據計算統計資料
      if (collections.length > 0) {
        const stats = {
          total_collections: collections.length,
          total_nfts_sold: collections.reduce((sum, col) => sum + (col.minted_count || 0), 0),
          total_revenue_sui: collections.reduce((sum, col) => {
            const revenue = (col.minted_count || 0) * (col.price || 0) * 0.85 // 85% 給 KOL
            return sum + revenue
          }, 0),
          active_collections: collections.filter(col => col.is_active).length
        }
        setStats(stats)
        console.log('📊 Calculated stats from blockchain data:', stats)
      } else {
        // 沒有 collections 時的預設統計
        setStats({
          total_collections: 0,
          total_nfts_sold: 0,
          total_revenue_sui: 0,
          active_collections: 0
        })
      }
    } catch (err) {
      console.error('Calculate stats error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleKOLRegistration = () => {
    console.log('🎯 === KOL REGISTRATION STARTED ===')
    console.log('📍 Contract Address:', CONTRACT_CONFIG.packageId)
    console.log('🔧 Function Target:', `${CONTRACT_CONFIG.packageId}::membership_nft::register_kol`)
    console.log('✅ ENTRY FUNCTION: register_kol is now entry fun - auto-transfers KOLCap to caller!')
    setIsRegistering(true)
    setError('')

    // entry函數會自動轉移KOLCap給調用者，不需要transferObjects
    const transaction = new Transaction()
    transaction.moveCall({
      target: `${CONTRACT_CONFIG.packageId}::membership_nft::register_kol`
    })
    
    // 使用useSignAndExecuteTransaction直接觸發錢包簽名
    signAndExecuteTransaction(
      { transaction },
      {
        onSuccess: (result) => {
          console.log('🎉 === KOL REGISTRATION SUCCESS ===')
          console.log('📍 Contract Address Used:', CONTRACT_CONFIG.packageId)
          console.log('📦 Transaction Result:', result)
          console.log('🆔 Transaction Digest:', result.digest)
          
          // 從transaction結果中解析KOLCap ID
          let kolCapId = null
          if (result.objectChanges) {
            for (const change of result.objectChanges) {
              if (change.type === 'created' && change.objectType && change.objectType.includes('KOLCap')) {
                kolCapId = change.objectId
                break
              }
            }
          }
          
          // 重新檢查KOL註冊狀態，確保區塊鏈狀態同步
          setTimeout(() => {
            checkKOLRegistration()
          }, 2000)
          
          setError('')
          alert(`🎉 成功在區塊鏈上註冊為KOL！\nTransaction: ${result.digest}${kolCapId ? `\nKOL Cap ID: ${kolCapId}` : ''}`)
          setIsRegistering(false)
        },
        onError: (error) => {
          console.error('KOL registration error:', error)
          setError(`KOL註冊失敗: ${error.message || '用戶取消或簽名失敗'}`)
          setIsRegistering(false)
        }
      }
    )
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)

    try {
      console.log('🎨 Creating NFT Collection using PTB with transferObjects...')
      
      // 檢查是否有 KOLCap
      if (!currentAccount) {
        throw new Error('請先連接錢包')
      }

      // 首先動態獲取當前錢包的KOLCap ID
      const response = await fetch(
        `https://fullnode.devnet.sui.io/`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'suix_getOwnedObjects',
            params: [
              currentAccount.address,
              {
                filter: {
                  StructType: `${CONTRACT_CONFIG.packageId}::membership_nft::KOLCap`
                },
                options: { showContent: true, showType: true }
              }
            ]
          })
        }
      )
      
      const data = await response.json()
      
      if (!data.result?.data?.length) {
        setError('未找到KOLCap，請先註冊為KOL')
        setCreating(false)
        return
      }
      
      const kolCapId = data.result.data[0].data.objectId
      console.log('🔍 Found KOLCap ID:', kolCapId)

      // 構建交易 - 使用 public fun + transferObjects 模式
      const transaction = new Transaction()
      
      console.log('📝 Collection parameters:', {
        name: createForm.name,
        symbol: createForm.symbol,
        price: parseFloat(createForm.price_sui),
        maxSupply: createForm.max_supply
      })
      
      // 使用新的 public_create_collection entry function - 自動轉移Collection給調用者
      transaction.moveCall({
        target: `${CONTRACT_CONFIG.packageId}::membership_nft::public_create_collection`,
        arguments: [
          transaction.object(kolCapId),
          transaction.pure.string(createForm.name),
          transaction.pure.string(createForm.symbol),
          transaction.pure.string(createForm.description),
          transaction.pure.u64(Math.floor(parseFloat(createForm.price_sui) * 1_000_000_000)), // 轉換為 MIST
          transaction.pure.u64(createForm.max_supply ? parseInt(createForm.max_supply) : 1000),
          transaction.pure.vector('u8', Array.from(new TextEncoder().encode(convertGoogleDriveUrl(createForm.image_url) || 'https://images.unsplash.com/photo-1620121692029-d088224ddc74?w=400&h=400&fit=crop&crop=center'))),
          transaction.pure.string(`專屬會員福利：${createForm.description}`)
        ]
      })
      
      signAndExecuteTransaction(
        { transaction },
        {
          onSuccess: async (result) => {
            console.log('🎉 NFT Collection created successfully!', result)
            
            // 從transaction結果中解析Collection ID
            let collectionId = null
            if (result.objectChanges) {
              for (const change of result.objectChanges) {
                if (change.type === 'created' && change.objectType && change.objectType.includes('NFTCollection')) {
                  collectionId = change.objectId
                  console.log('🆔 Collection ID:', collectionId)
                  
                  // 立即保存新Collection ID到本地存儲
                  if (currentAccount && collectionId) {
                    saveCollectionId(currentAccount.address, collectionId, {
                      name: createForm.name,
                      symbol: createForm.symbol,
                      transactionDigest: result.digest
                    })
                  }
                  break
                }
              }
            }
            
            // 重置表單並刷新數據
            setShowCreateForm(false)
            setCreateForm({
              name: '',
              symbol: '',
              description: '',
              max_supply: '',
              price_sui: '1.0',
              image_url: ''
            })
            
            // 延遲刷新以確保區塊鏈狀態同步
            setTimeout(() => {
              fetchCollections()
              fetchStats()
            }, 3000)
            
            setError('')
            alert(`🎉 Collection "${createForm.name}" 已成功建立到區塊鏈!\nTransaction: ${result.digest}${collectionId ? `\nCollection ID: ${collectionId}` : ''}`)
            setCreating(false)
          },
          onError: (signError) => {
            console.error('Collection creation error:', signError)
            setError(`建立Collection失敗: ${signError.message || '用戶取消或簽名失敗'}`)
            setCreating(false)
          }
        }
      )

    } catch (err: any) {
      console.error('Transaction preparation error:', err)
      setError(`建立Collection失敗: ${err.message}`)
      setCreating(false)
    }
  }

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>請先登入</h2>
        <p>您需要連接錢包並登入才能訪問此頁面</p>
      </div>
    )
  }

  if (!isKOL()) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>存取被拒絕</h2>
        <p>此頁面僅限KOL用戶訪問</p>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      <header style={{ marginBottom: '30px' }}>
        <h1>🎨 KOL Collection 管理中心</h1>
        <p>歡迎回來，{user.name || user.wallet_address?.slice(0, 10) + '...'}</p>
      </header>

      {/* 統計數據 */}
      {stats && (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
          gap: '20px', 
          marginBottom: '30px' 
        }}>
          <div style={{ 
            background: '#f8f9fa', 
            padding: '20px', 
            borderRadius: '8px', 
            textAlign: 'center' 
          }}>
            <h3 style={{ margin: '0 0 10px 0', color: '#007bff' }}>
              {stats.total_collections}
            </h3>
            <p style={{ margin: 0, color: '#6c757d' }}>我的Collections</p>
          </div>
          <div style={{ 
            background: '#f8f9fa', 
            padding: '20px', 
            borderRadius: '8px', 
            textAlign: 'center' 
          }}>
            <h3 style={{ margin: '0 0 10px 0', color: '#28a745' }}>
              {stats.total_nfts_minted}
            </h3>
            <p style={{ margin: 0, color: '#6c757d' }}>總NFT銷量</p>
          </div>
          <div style={{ 
            background: '#f8f9fa', 
            padding: '20px', 
            borderRadius: '8px', 
            textAlign: 'center' 
          }}>
            <h3 style={{ margin: '0 0 10px 0', color: '#ffc107' }}>
              {stats.total_revenue_sui} SUI
            </h3>
            <p style={{ margin: 0, color: '#6c757d' }}>總收益</p>
          </div>
        </div>
      )}

      {/* 合約地址顯示 */}
      <div style={{
        marginBottom: '20px',
        padding: '15px',
        backgroundColor: '#f8f9fa',
        border: '1px solid #dee2e6',
        borderRadius: '8px',
        fontFamily: 'monospace'
      }}>
        <div style={{ marginBottom: '8px', fontWeight: 'bold', color: '#495057' }}>📍 當前使用的合約地址:</div>
        <div style={{
          fontSize: '14px',
          color: '#007bff',
          wordBreak: 'break-all',
          backgroundColor: '#ffffff',
          padding: '8px',
          border: '1px solid #ced4da',
          borderRadius: '4px'
        }}>
          {CONTRACT_CONFIG.packageId}
        </div>
      </div>

      {/* 操作按鈕 */}
      <div style={{ marginBottom: '30px' }}>
        {!isKOLRegistered && (
          <button
            onClick={handleKOLRegistration}
            disabled={isRegistering}
            style={{
              background: isRegistering ? '#6c757d' : '#28a745',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '6px',
              fontSize: '16px',
              cursor: isRegistering ? 'not-allowed' : 'pointer',
              marginRight: '10px'
            }}
          >
            {isRegistering ? '🔄 註冊中...' : '🎯 註冊為區塊鏈KOL'}
          </button>
        )}
        
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          disabled={!isKOLRegistered}
          style={{
            background: !isKOLRegistered ? '#6c757d' : '#007bff',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '6px',
            fontSize: '16px',
            cursor: !isKOLRegistered ? 'not-allowed' : 'pointer',
            marginRight: '10px'
          }}
          title={!isKOLRegistered ? '請先註冊為區塊鏈KOL' : ''}
        >
          {showCreateForm ? '取消建立' : '+ 建立新Collection'}
        </button>
        
        <button
          onClick={() => {
            fetchCollections()
            fetchStats()
          }}
          style={{
            background: '#6c757d',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '6px',
            fontSize: '16px',
            cursor: 'pointer'
          }}
        >
          🔄 重新載入
        </button>
      </div>

      {/* 建立Collection表單 */}
      {showCreateForm && (
        <div style={{ 
          background: '#f8f9fa', 
          padding: '25px', 
          borderRadius: '8px', 
          marginBottom: '30px' 
        }}>
          <h3>建立新的NFT Collection</h3>
          <form onSubmit={handleCreateSubmit}>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                Collection 名稱 *
              </label>
              <input
                type="text"
                value={createForm.name}
                onChange={(e) => setCreateForm({...createForm, name: e.target.value})}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '16px'
                }}
                required
                placeholder="例如：星星的專屬會員NFT"
              />
            </div>
            
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                符號 (Symbol) *
              </label>
              <input
                type="text"
                value={createForm.symbol}
                onChange={(e) => setCreateForm({...createForm, symbol: e.target.value})}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '16px'
                }}
                required
                placeholder="例如：STAR"
              />
            </div>
            
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                描述 *
              </label>
              <textarea
                value={createForm.description}
                onChange={(e) => setCreateForm({...createForm, description: e.target.value})}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '16px',
                  minHeight: '80px',
                  resize: 'vertical'
                }}
                required
                placeholder="描述您的NFT Collection..."
              />
            </div>
            
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                圖片網址 (可選)
              </label>
              <input
                type="url"
                value={createForm.image_url || ''}
                onChange={(e) => setCreateForm({...createForm, image_url: e.target.value})}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '16px'
                }}
                placeholder="https://example.com/image.jpg"
              />
              <small style={{ color: '#6c757d', fontSize: '14px' }}>
                不填將使用預設圖片 (推薦使用 400x400 像素的圖片)
              </small>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                  最大供應量 (可選)
                </label>
                <input
                  type="number"
                  value={createForm.max_supply}
                  onChange={(e) => setCreateForm({...createForm, max_supply: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '16px'
                  }}
                  placeholder="不填表示無限制"
                />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                  價格 (SUI) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={createForm.price_sui}
                  onChange={(e) => setCreateForm({...createForm, price_sui: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '16px'
                  }}
                  required
                />
              </div>
            </div>
            
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="submit"
                disabled={creating}
                style={{
                  background: creating ? '#6c757d' : '#28a745',
                  color: 'white',
                  border: 'none',
                  padding: '12px 24px',
                  borderRadius: '6px',
                  fontSize: '16px',
                  cursor: creating ? 'not-allowed' : 'pointer'
                }}
              >
                {creating ? '建立中...' : '確認建立'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                style={{
                  background: '#6c757d',
                  color: 'white',
                  border: 'none',
                  padding: '12px 24px',
                  borderRadius: '6px',
                  fontSize: '16px',
                  cursor: 'pointer'
                }}
              >
                取消
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 錯誤訊息 */}
      {error && (
        <div style={{
          background: '#f8d7da',
          color: '#721c24',
          padding: '15px',
          borderRadius: '6px',
          marginBottom: '20px',
          border: '1px solid #f5c6cb'
        }}>
          {error}
          <button
            onClick={() => setError('')}
            style={{
              float: 'right',
              background: 'none',
              border: 'none',
              fontSize: '18px',
              cursor: 'pointer',
              color: '#721c24'
            }}
          >
            ×
          </button>
        </div>
      )}

      {/* Collections 清單 */}
      <div>
        <h2>我的NFT Collections</h2>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <p>載入中...</p>
          </div>
        ) : collections.length === 0 ? (
          <div style={{ 
            textAlign: 'center', 
            padding: '40px', 
            background: '#f8f9fa', 
            borderRadius: '8px' 
          }}>
            <h3>尚未建立任何Collection</h3>
            <p>點擊上方「建立新Collection」按鈕開始創建您的第一個NFT系列</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '20px' }}>
            {collections.map((collection) => (
              <div
                key={collection.id}
                style={{
                  background: 'white',
                  border: '1px solid #dee2e6',
                  borderRadius: '8px',
                  padding: '20px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                {/* Collection 圖片 */}
                {collection.image_url && (
                  <div style={{ marginBottom: '15px' }}>
                    <img
                      src={collection.image_url}
                      alt={collection.name}
                      style={{
                        width: '100%',
                        height: '200px',
                        objectFit: 'cover',
                        borderRadius: '6px',
                        border: '1px solid #dee2e6'
                      }}
                      onError={(e) => {
                        console.log('圖片載入失敗，使用預設圖片:', collection.image_url)
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1620121692029-d088224ddc74?w=400&h=400&fit=crop&crop=center'
                      }}
                    />
                  </div>
                )}
                <h4 style={{ margin: '0 0 10px 0', color: '#343a40' }}>
                  {collection.name}
                </h4>
                <p style={{ margin: '0 0 10px 0', color: '#6c757d', fontSize: '14px' }}>
                  符號: {collection.symbol}
                </p>
                <p style={{ margin: '0 0 15px 0', color: '#495057', fontSize: '14px' }}>
                  {collection.description}
                </p>
                
                <div style={{ marginBottom: '15px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                    <span style={{ fontSize: '14px', color: '#6c757d' }}>已售出:</span>
                    <span style={{ fontSize: '14px', fontWeight: 'bold' }}>
                      {collection.current_supply}{collection.max_supply ? `/${collection.max_supply}` : ''}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                    <span style={{ fontSize: '14px', color: '#6c757d' }}>價格:</span>
                    <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#007bff' }}>
                      {collection.price_sui} SUI
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '14px', color: '#6c757d' }}>總收益:</span>
                    <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#28a745' }}>
                      {collection.total_revenue} SUI
                    </span>
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    onClick={() => {
                      console.log('🔧 管理 Collection:', collection.name)
                      alert(`管理功能開發中\nCollection: ${collection.name}\nID: ${collection.id}`)
                    }}
                    style={{
                      background: '#007bff',
                      color: 'white',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '4px',
                      fontSize: '14px',
                      cursor: 'pointer',
                      flex: 1
                    }}
                  >
                    管理
                  </button>
                  <button
                    onClick={() => {
                      console.log('📋 查看 Collection 詳情:', collection)
                      alert(`Collection 詳情:\n名稱: ${collection.name}\n符號: ${collection.symbol}\n價格: ${collection.price_sui} SUI\n供應量: ${collection.current_supply}/${collection.max_supply}`)
                    }}
                    style={{
                      background: '#6c757d',
                      color: 'white',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '4px',
                      fontSize: '14px',
                      cursor: 'pointer',
                      flex: 1
                    }}
                  >
                    詳情
                  </button>
                </div>
                
                <p style={{ margin: '15px 0 0 0', fontSize: '12px', color: '#6c757d' }}>
                  建立時間: {new Date(collection.created_at).toLocaleDateString('zh-TW')}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Task Approval Section */}
        {isKOLRegistered && (
          <div style={{
            marginTop: '40px',
            padding: '25px',
            backgroundColor: '#fff3cd',
            border: '1px solid #ffeaa7',
            borderRadius: '8px'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '20px'
            }}>
              <h3 style={{
                margin: 0,
                color: '#856404',
                fontSize: '20px'
              }}>
                🎯 任務批准管理
              </h3>
              <button
                onClick={() => setShowTaskApproval(!showTaskApproval)}
                style={{
                  background: showTaskApproval ? '#dc3545' : '#ffc107',
                  color: showTaskApproval ? 'white' : '#212529',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: '4px',
                  fontSize: '16px',
                  cursor: 'pointer',
                  fontWeight: 'bold'
                }}
              >
                {showTaskApproval ? '關閉' : '批准任務'}
              </button>
            </div>

            <p style={{
              margin: '10px 0 20px 0',
              color: '#856404',
              fontSize: '14px',
              lineHeight: '1.5'
            }}>
              💡 在這裡批准用戶提交的TaskAuthToken並更新其NFT任務狀態
            </p>

            {showTaskApproval && (
              <div style={{
                backgroundColor: 'white',
                padding: '20px',
                border: '1px solid #dee2e6',
                borderRadius: '4px'
              }}>
                <h4 style={{ marginBottom: '20px', color: '#495057' }}>批准任務表單</h4>

                <div style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                    TaskAuthToken ID *
                  </label>
                  <input
                    type="text"
                    value={approvalForm.taskAuthTokenId}
                    onChange={(e) => setApprovalForm({...approvalForm, taskAuthTokenId: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '10px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '16px',
                      fontFamily: 'monospace'
                    }}
                    placeholder="0x..."
                    required
                  />
                  <small style={{ color: '#6c757d', fontSize: '12px' }}>
                    從區塊鏈瀏覽器中複製TaskAuthToken物件ID
                  </small>
                </div>

                <div style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                    會員NFT ID *
                  </label>
                  <input
                    type="text"
                    value={approvalForm.memberNftId}
                    onChange={(e) => setApprovalForm({...approvalForm, memberNftId: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '10px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '16px',
                      fontFamily: 'monospace'
                    }}
                    placeholder="0x..."
                    required
                  />
                  <small style={{ color: '#6c757d', fontSize: '12px' }}>
                    要更新的會員NFT物件ID
                  </small>
                </div>

                <div style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                    任務ID
                  </label>
                  <input
                    type="text"
                    value={approvalForm.taskId}
                    onChange={(e) => setApprovalForm({...approvalForm, taskId: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '10px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '16px'
                    }}
                  />
                </div>

                <div style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                    任務URL
                  </label>
                  <input
                    type="url"
                    value={approvalForm.taskUrl}
                    onChange={(e) => setApprovalForm({...approvalForm, taskUrl: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '10px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '16px'
                    }}
                  />
                </div>

                <div style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold' }}>
                    任務完成狀態
                  </label>
                  <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <input
                        type="checkbox"
                        checked={approvalForm.isLiked}
                        onChange={(e) => setApprovalForm({...approvalForm, isLiked: e.target.checked})}
                      />
                      👍 已按讚
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <input
                        type="checkbox"
                        checked={approvalForm.isCommented}
                        onChange={(e) => setApprovalForm({...approvalForm, isCommented: e.target.checked})}
                      />
                      💬 已留言
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <input
                        type="checkbox"
                        checked={approvalForm.isSubscribed}
                        onChange={(e) => setApprovalForm({...approvalForm, isSubscribed: e.target.checked})}
                      />
                      🔔 已訂閱
                    </label>
                  </div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                    獎勵積分
                  </label>
                  <input
                    type="number"
                    value={approvalForm.rewardPoints}
                    onChange={(e) => setApprovalForm({...approvalForm, rewardPoints: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '10px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '16px'
                    }}
                    min="0"
                    placeholder="100"
                  />
                </div>

                <button
                  onClick={async () => {
                    if (!approvalForm.taskAuthTokenId || !approvalForm.memberNftId) {
                      alert('請填寫必要欄位: TaskAuthToken ID 和 會員NFT ID')
                      return
                    }

                    setApprovingTask(true)

                    try {
                      console.log('🔍 === KOL TASK APPROVAL STARTED ===')
                      console.log('📍 Contract Address:', CONTRACT_CONFIG.packageId)
                      console.log('🎯 Approval Data:', approvalForm)

                      if (!currentAccount) {
                        throw new Error('請先連接錢包')
                      }

                      // 查詢KOLCap
                      const response = await fetch('https://fullnode.devnet.sui.io:443', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                          jsonrpc: '2.0',
                          id: 1,
                          method: 'suix_getOwnedObjects',
                          params: [
                            currentAccount.address,
                            {
                              filter: {
                                StructType: `${CONTRACT_CONFIG.packageId}::membership_nft::KOLCap`
                              },
                              options: { showContent: true, showType: true }
                            }
                          ]
                        })
                      })

                      const data = await response.json()

                      if (!data.result?.data?.length) {
                        throw new Error('未找到KOLCap，請先註冊為KOL')
                      }

                      const kolCapId = data.result.data[0].data.objectId
                      console.log('🔍 Found KOLCap ID:', kolCapId)

                      // 構建批准任務交易
                      const transaction = new Transaction()

                      transaction.moveCall({
        target: `${CONTRACT_CONFIG.packageId}::membership_nft::public_approve_and_update_task`,
                        arguments: [
                          transaction.object(kolCapId),                                    // KOLCap
                          transaction.object(approvalForm.taskAuthTokenId),              // TaskAuthToken
                          transaction.object(approvalForm.memberNftId),                   // MembershipNFT (mutable)
                          transaction.pure.string(approvalForm.taskId),                   // task_id
                          transaction.pure.string(approvalForm.taskUrl),                  // task_url
                          transaction.pure.bool(approvalForm.isLiked),                    // is_liked
                          transaction.pure.bool(approvalForm.isCommented),                // is_commented
                          transaction.pure.bool(approvalForm.isSubscribed),               // is_subscribed
                          transaction.pure.u64(parseInt(approvalForm.rewardPoints)),      // reward_points
                        ]
                      })

                      console.log('📝 Transaction prepared for task approval')

                      signAndExecuteTransaction(
                        { transaction },
                        {
                          onSuccess: (result) => {
                            console.log('🎉 Task approved successfully!', result)
                            alert(`🎉 任務批准成功!\nTransaction: ${result.digest}\n\n任務已更新到會員NFT中！`)

                            // 重置表單
                            setApprovalForm({
                              taskAuthTokenId: '',
                              memberNftId: '',
                              taskId: 'demo-task-001',
                              taskUrl: 'https://youtube.com/watch?v=demo',
                              isLiked: false,
                              isCommented: false,
                              isSubscribed: false,
                              rewardPoints: '100'
                            })

                            setApprovingTask(false)
                          },
                          onError: (error) => {
                            console.error('Task approval error:', error)
                            alert(`任務批准失敗: ${error.message || '用戶取消或簽名失敗'}`)
                            setApprovingTask(false)
                          }
                        }
                      )
                    } catch (error) {
                      console.error('Task approval error:', error)
                      alert(`任務批准失敗: ${error.message}`)
                      setApprovingTask(false)
                    }
                  }}
                  disabled={approvingTask || !approvalForm.taskAuthTokenId || !approvalForm.memberNftId}
                  style={{
                    width: '100%',
                    padding: '12px',
                    backgroundColor: approvingTask ? '#6c757d' : '#28a745',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    fontSize: '16px',
                    fontWeight: 'bold',
                    cursor: approvingTask ? 'not-allowed' : 'pointer'
                  }}
                >
                  {approvingTask ? '批准中...' : '🎯 批准任務'}
                </button>

                <div style={{
                  marginTop: '20px',
                  padding: '15px',
                  backgroundColor: '#e9ecef',
                  borderRadius: '4px',
                  fontSize: '14px',
                  color: '#495057'
                }}>
                  <h5 style={{ margin: '0 0 10px 0' }}>📝 操作說明：</h5>
                  <ol style={{ margin: '0', paddingLeft: '20px' }}>
                    <li>用戶通過TaskWall提交TaskAuthToken後會自動轉給KOL</li>
                    <li>在區塊鏈瀏覽器查找TaskAuthToken和會員NFT的物件ID</li>
                    <li>填寫表單並選擇任務完成狀態</li>
                    <li>點擊批准後，任務狀態會更新到會員NFT中</li>
                    <li>TaskAuthToken會被銷毀，積分會累加到NFT</li>
                  </ol>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default KOLCollectionManager