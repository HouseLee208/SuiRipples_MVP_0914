import React, { useState, useEffect } from 'react'
import { useUser } from '../contexts/UserContext'
import { useCurrentAccount, useSignPersonalMessage, useSuiClient, useSignAndExecuteTransaction, useDisconnectWallet } from '@mysten/dapp-kit'
import { Transaction } from '@mysten/sui/transactions'
import { useNavigate } from 'react-router-dom'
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

// 已知的Collection IDs (全局已知的Collections) - 新合約
const KNOWN_COLLECTIONS = [
  '0x71f3c57c5f65325f14bf64b88769fe632888b0604c2c0e0c68773dcaaabf6287' // House Demo Day Collection (新合約)
]

// 獲取所有KOL的Collection IDs
const getAllStoredCollectionIds = (): string[] => {
  const allIds: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && key.startsWith('sui_kol_collections_')) {
      const stored = JSON.parse(localStorage.getItem(key) || '{}')
      allIds.push(...Object.keys(stored))
    }
  }
  return [...new Set([...allIds, ...KNOWN_COLLECTIONS])]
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
  image_url?: string
  created_at: string
}

interface KOLWithCollections {
  kol_address: string
  kol_name: string
  total_collections: number
  total_revenue: string
  collections: Collection[]
}

const NFTMarketplace: React.FC = () => {
  const { user, logout } = useUser()
  const currentAccount = useCurrentAccount()
  const suiClient = useSuiClient()
  const { mutate: signAndExecute } = useSignAndExecuteTransaction()
  const { mutate: disconnect } = useDisconnectWallet()
  const navigate = useNavigate()
  const [kolsData, setKolsData] = useState<KOLWithCollections[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>('')
  const [selectedKOL, setSelectedKOL] = useState<string | null>(null)
  const [minting, setMinting] = useState<string | null>(null)
  
  // 檢查用戶是否已連接錢包且已登入
  const isLoggedIn = !!(currentAccount && user)
  
  // Debug信息
  console.log('NFTMarketplace - currentAccount:', currentAccount?.address)
  console.log('NFTMarketplace - user:', user)
  console.log('NFTMarketplace - isLoggedIn:', isLoggedIn)

  useEffect(() => {
    fetchKOLMarketplace()
  }, [])

  const fetchKOLMarketplace = async () => {
    try {
      setLoading(true)
      setError('')
      
      console.log('🔍 Fetching marketplace data from backend API...')
      
      // 首先從後台API獲取所有KOL和他們的Collections
      try {
        const marketplaceResponse = await fetch('http://localhost:3001/api/nft/marketplace/kols', {
          credentials: 'include'
        })
        
        if (marketplaceResponse.ok) {
          const marketplaceData = await marketplaceResponse.json()
          console.log('🔍 Backend marketplace data:', marketplaceData)
          
          if (marketplaceData.success && marketplaceData.kols && marketplaceData.kols.length > 0) {
            // 如果後台已經返回完整的KOL數據，直接使用
            console.log('✅ Using backend KOL data directly')
            const kolsWithData = marketplaceData.kols.map((kol: any) => ({
              kol_address: kol.kol_address,
              kol_name: kol.kol_name || `KOL-${kol.kol_address?.slice(0, 8)}...${kol.kol_address?.slice(-6)}`,
              total_collections: kol.total_collections || kol.collections?.length || 0,
              total_revenue: '0', // 計算總收益
              collections: kol.collections || []
            }))
            
            setKolsData(kolsWithData)
            setLoading(false)
            return
          }
        }
      } catch (backendError) {
        console.warn('⚠️ Backend API failed, falling back to blockchain query:', backendError)
      }
      
      // 如果後台API失敗，回退到區塊鏈直接查詢
      console.log('⚠️ Backend incomplete, falling back to direct blockchain query by Collection IDs')
      
      // 獲取所有已知的Collection IDs
      const allCollectionIds = getAllStoredCollectionIds()
      console.log('📋 已知的Collection IDs:', allCollectionIds)
      
      if (allCollectionIds.length === 0) {
        console.log('❌ 沒有可查詢的Collection IDs')
        setKolsData([])
        setLoading(false)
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
            const collectionKolAddress = fields.kol_address
            
            const collection = {
              id: collectionId,
              name: fields.name || 'Unknown',
              symbol: fields.symbol || 'UNK',
              description: fields.description || '',
              max_supply: fields.max_supply || 0,
              current_supply: fields.minted_count || 0,
              price_sui: ((fields.price || 0) / 1_000_000_000).toString(),
              kol_name: fields.name || `KOL-${collectionKolAddress?.slice(0, 6)}...${collectionKolAddress?.slice(-4)}`,
              kol_wallet: collectionKolAddress,
              image_url: convertGoogleDriveUrl(
                fields.image_url?.fields?.url ||
                fields.image_url ||
                'https://images.unsplash.com/photo-1620121692029-d088224ddc74?w=400&h=400&fit=crop&crop=center'
              ),
              created_at: new Date().toISOString()
            }
            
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
      const allCollections = results.filter(col => col !== null)
      
      console.log('📋 成功載入的Collections:', allCollections)
      
      if (allCollections.length > 0) {
        // 按 KOL 地址組織數據
        const kolsMap = new Map<string, KOLWithCollections>()
        
        allCollections.forEach((collection) => {
          const kolAddress = collection.kol_wallet
          
          if (!kolsMap.has(kolAddress)) {
            kolsMap.set(kolAddress, {
              kol_address: kolAddress,
              kol_name: `KOL-${kolAddress?.slice(0, 6)}...${kolAddress?.slice(-4)}`,
              total_collections: 0,
              total_revenue: '0',
              collections: []
            })
          }
          
          const kolData = kolsMap.get(kolAddress)!
          kolData.collections.push(collection)
          kolData.total_collections = kolData.collections.length
          
          // 更新KOL名稱(使用最新的Collection名稱)
          if (collection.name && collection.name !== 'Unknown') {
            kolData.kol_name = collection.name
          }
          
          // 計算總收益 (85% 給 KOL)
          const totalRevenue = kolData.collections.reduce((sum, col) => {
            const revenue = parseFloat(col.current_supply.toString()) * parseFloat(col.price_sui) * 0.85
            return sum + revenue
          }, 0)
          kolData.total_revenue = totalRevenue.toFixed(2)
        })
        
        const kolsDataArray = Array.from(kolsMap.values())
        console.log('✅ 成功載入市場數據:', kolsDataArray)
        setKolsData(kolsDataArray)
      } else {
        console.log('❌ 在市場中沒有找到可用的Collections')
        setKolsData([])
      }
    } catch (err) {
      setError('載入市場數據失敗')
      console.error('Fetch marketplace from blockchain error:', err)
      setKolsData([])
    } finally {
      setLoading(false)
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
      
      // 斷開錢包連接
      disconnect()
      
      // 導向首頁
      navigate('/')
      
      console.log('✅ Logout successful')
      
    } catch (error) {
      console.error('Logout error:', error)
      // 即使後端登出失敗，也要清除前端狀態
      logout()
      disconnect()
      navigate('/')
    }
  }

  const handleMintNFT = async (collectionId: string, price: string) => {
    if (!isLoggedIn || !currentAccount) {
      setError('請先連接錢包並登入')
      return
    }

    setMinting(collectionId)
    try {
      console.log('🔄 開始鑄造NFT...', { collectionId, price })
      
      // 創建交易
      const tx = new Transaction()
      
      // 創建支付貨幣 (轉換SUI到MIST)
      const priceInMist = Math.floor(parseFloat(price) * 1_000_000_000)
      const [coin] = tx.splitCoins(tx.gas, [priceInMist])
      
      // 調用智能合約鑄造NFT
      tx.moveCall({
        target: `${CONTRACT_CONFIG.packageId}::membership_nft::public_mint_nft`,
        arguments: [
          tx.object(collectionId), // Collection對象引用
          coin // 支付代幣
        ]
      })
      
      // 簽名並執行交易
      signAndExecute(
        { 
          transaction: tx,
        },
        {
          onSuccess: (result) => {
            console.log('🎉 NFT鑄造成功!', result)
            
            // 分析返回的objectChanges來找到新創建的NFT ID
            let nftId = null
            if (result.objectChanges) {
              for (const change of result.objectChanges) {
                if (change.type === 'created' && change.objectType && change.objectType.includes('MembershipNFT')) {
                  nftId = change.objectId
                  break
                }
              }
            }
            
            alert(`🎉 成功鑄造NFT！\nTransaction: ${result.digest}${nftId ? `\nNFT ID: ${nftId}` : ''}`)
            
            // 刷新數據
            fetchKOLMarketplace()
          },
          onError: (error) => {
            console.error('❌ NFT鑄造失敗:', error)
            setError(`NFT鑄造失敗: ${error.message || '未知錯誤'}`)
          }
        }
      )
    } catch (err: any) {
      console.error('❌ NFT鑄造準備失敗:', err)
      setError(`NFT鑄造失敗: ${err.message || '未知錯誤'}`)
    } finally {
      setMinting(null)
    }
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>🔄 載入市場數據中...</h2>
        <p>請稍候，正在從區塊鏈載入NFT Collection資訊</p>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      {/* Header */}
      <header style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '30px',
        padding: '20px',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: '12px',
        color: 'white'
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '28px' }}>🏪 NFT 市集</h1>
          <p style={{ margin: '5px 0 0 0', opacity: 0.9 }}>發現和購買獨特的會員制NFT</p>
        </div>
        
        {isLoggedIn ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '14px', opacity: 0.9 }}>
                {user?.name || '匿名用戶'}
              </div>
              <div style={{ fontSize: '12px', opacity: 0.7 }}>
                {currentAccount?.address?.slice(0, 6)}...{currentAccount?.address?.slice(-4)}
              </div>
            </div>
            <button
              onClick={handleLogout}
              style={{
                background: 'rgba(255,255,255,0.2)',
                border: '1px solid rgba(255,255,255,0.3)',
                color: 'white',
                padding: '8px 16px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              登出
            </button>
          </div>
        ) : (
          <div style={{ 
            background: 'rgba(255,255,255,0.2)', 
            padding: '12px 20px', 
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.3)'
          }}>
            <div style={{ fontSize: '14px' }}>🔒 未登入</div>
            <div style={{ fontSize: '12px', opacity: 0.8 }}>請先連接錢包並登入</div>
          </div>
        )}
      </header>

      {/* Error Message */}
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

      {/* Market Stats */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '15px',
        marginBottom: '30px'
      }}>
        <div style={{
          background: '#e8f4fd',
          padding: '20px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <h3 style={{ margin: '0 0 10px 0', color: '#1a73e8' }}>
            {kolsData.length}
          </h3>
          <p style={{ margin: 0, color: '#5f6368' }}>活躍的KOL</p>
        </div>
        
        <div style={{
          background: '#fef7e0',
          padding: '20px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <h3 style={{ margin: '0 0 10px 0', color: '#f9ab00' }}>
            {kolsData.reduce((sum, kol) => sum + kol.total_collections, 0)}
          </h3>
          <p style={{ margin: 0, color: '#5f6368' }}>NFT Collection</p>
        </div>
        
        <div style={{
          background: '#e8f5e8',
          padding: '20px',
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <h3 style={{ margin: '0 0 10px 0', color: '#137333' }}>
            {kolsData.reduce((sum, kol) => sum + kol.collections.reduce((s, col) => s + col.current_supply, 0), 0)}
          </h3>
          <p style={{ margin: 0, color: '#5f6368' }}>已鑄造NFT</p>
        </div>
      </div>

      {/* KOL Collections */}
      {kolsData.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: '#f8f9fa',
          borderRadius: '12px',
          border: '2px dashed #dee2e6'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '20px' }}>🏪</div>
          <h3>市場暫時沒有可用的NFT Collection</h3>
          <p style={{ color: '#6c757d', maxWidth: '400px', margin: '0 auto' }}>
            目前沒有KOL創建NFT Collection，或系統正在同步區塊鏈數據。
            請稍後再試，或聯繫管理員。
          </p>
          <button
            onClick={fetchKOLMarketplace}
            style={{
              marginTop: '20px',
              background: '#007bff',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            🔄 重新載入
          </button>
        </div>
      ) : (
        <div>
          {kolsData.map((kol) => (
            <div
              key={kol.kol_address}
              style={{
                marginBottom: '40px',
                background: 'white',
                borderRadius: '12px',
                overflow: 'hidden',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                border: '1px solid #e3e6ea'
              }}
            >
              {/* KOL Header */}
              <div
                style={{
                  background: 'linear-gradient(90deg, #f8f9fa 0%, #e9ecef 100%)',
                  padding: '25px',
                  borderBottom: '1px solid #dee2e6',
                  cursor: 'pointer'
                }}
                onClick={() => setSelectedKOL(selectedKOL === kol.kol_address ? null : kol.kol_address)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h3 style={{ 
                      margin: '0 0 8px 0', 
                      fontSize: '24px', 
                      color: '#343a40',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px'
                    }}>
                      👑 {kol.kol_name}
                    </h3>
                    <p style={{ margin: '0', color: '#6c757d', fontSize: '14px' }}>
                      錢包地址: {kol.kol_address}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#28a745' }}>
                      {kol.total_collections} Collections
                    </div>
                    <div style={{ fontSize: '14px', color: '#6c757d' }}>
                      總收益: {kol.total_revenue} SUI
                    </div>
                  </div>
                </div>
                
                <div style={{ 
                  marginTop: '15px',
                  fontSize: '14px',
                  color: '#495057',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  {selectedKOL === kol.kol_address ? '▼' : '▶'} 
                  點擊{selectedKOL === kol.kol_address ? '收起' : '展開'} Collections
                </div>
              </div>

              {/* Collections Grid */}
              {selectedKOL === kol.kol_address && (
                <div style={{ padding: '25px' }}>
                  {kol.collections.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#6c757d' }}>
                      <div style={{ fontSize: '32px', marginBottom: '10px' }}>📦</div>
                      <p>此KOL暫無可用的Collection</p>
                    </div>
                  ) : (
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                      gap: '20px'
                    }}>
                      {kol.collections.map((collection) => (
                        <div
                          key={collection.id}
                          style={{
                            background: '#f8f9fa',
                            borderRadius: '12px',
                            overflow: 'hidden',
                            border: '1px solid #e9ecef',
                            transition: 'transform 0.2s, box-shadow 0.2s'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'translateY(-2px)'
                            e.currentTarget.style.boxShadow = '0 8px 20px rgba(0,0,0,0.15)'
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'translateY(0)'
                            e.currentTarget.style.boxShadow = 'none'
                          }}
                        >
                          {/* Collection Image */}
                          <div style={{ 
                            height: '200px', 
                            backgroundImage: `url(${convertGoogleDriveUrl(collection.image_url || '')})`,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                            position: 'relative'
                          }}>
                            <div style={{
                              position: 'absolute',
                              top: '10px',
                              right: '10px',
                              background: 'rgba(0,0,0,0.7)',
                              color: 'white',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              fontSize: '12px'
                            }}>
                              {collection.symbol}
                            </div>
                          </div>

                          {/* Collection Info */}
                          <div style={{ padding: '20px' }}>
                            <h4 style={{ 
                              margin: '0 0 12px 0', 
                              fontSize: '20px', 
                              color: '#343a40' 
                            }}>
                              {collection.name}
                            </h4>
                            
                            <p style={{ 
                              margin: '0 0 15px 0', 
                              color: '#6c757d', 
                              fontSize: '14px',
                              lineHeight: '1.5'
                            }}>
                              {collection.description || '暫無描述'}
                            </p>

                            {/* Collection Stats */}
                            <div style={{ marginBottom: '20px' }}>
                              <div style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                marginBottom: '8px' 
                              }}>
                                <span style={{ fontSize: '14px', color: '#6c757d' }}>價格</span>
                                <span style={{ 
                                  fontSize: '16px', 
                                  fontWeight: 'bold', 
                                  color: '#007bff' 
                                }}>
                                  {collection.price_sui} SUI
                                </span>
                              </div>
                              
                              <div style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                marginBottom: '8px' 
                              }}>
                                <span style={{ fontSize: '14px', color: '#6c757d' }}>已售出</span>
                                <span style={{ fontSize: '14px', fontWeight: 'bold' }}>
                                  {collection.current_supply}
                                  {collection.max_supply ? `/${collection.max_supply}` : ''}
                                </span>
                              </div>

                              {collection.max_supply && (
                                <div style={{
                                  background: '#e9ecef',
                                  height: '8px',
                                  borderRadius: '4px',
                                  overflow: 'hidden',
                                  marginTop: '8px'
                                }}>
                                  <div style={{
                                    background: '#28a745',
                                    height: '100%',
                                    width: `${(collection.current_supply / collection.max_supply) * 100}%`,
                                    borderRadius: '4px'
                                  }}></div>
                                </div>
                              )}
                            </div>

                            {/* Action Button */}
                            <button
                              onClick={() => handleMintNFT(collection.id, collection.price_sui)}
                              disabled={!isLoggedIn || minting === collection.id}
                              style={{
                                width: '100%',
                                background: !isLoggedIn ? '#6c757d' : (minting === collection.id ? '#ffc107' : '#28a745'),
                                color: 'white',
                                border: 'none',
                                padding: '14px',
                                borderRadius: '8px',
                                fontSize: '16px',
                                fontWeight: 'bold',
                                cursor: !isLoggedIn ? 'not-allowed' : (minting === collection.id ? 'wait' : 'pointer'),
                                transition: 'background 0.2s'
                              }}
                              title={!isLoggedIn ? '請先連接錢包並登入' : ''}
                            >
                              {minting === collection.id 
                                ? '🔄 鑄造中...' 
                                : !isLoggedIn 
                                  ? '🔒 請先登入' 
                                  : `💎 購買 NFT (${collection.price_sui} SUI)`
                              }
                            </button>

                            <div style={{ 
                              marginTop: '12px', 
                              fontSize: '12px', 
                              color: '#6c757d',
                              textAlign: 'center'
                            }}>
                              Collection ID: {collection.id.slice(0, 8)}...{collection.id.slice(-8)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Refresh Button */}
      <div style={{ textAlign: 'center', marginTop: '40px' }}>
        <button
          onClick={fetchKOLMarketplace}
          style={{
            background: '#6c757d',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '6px',
            fontSize: '16px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            margin: '0 auto'
          }}
        >
          🔄 重新整理市場
        </button>
      </div>
    </div>
  )
}

export default NFTMarketplace