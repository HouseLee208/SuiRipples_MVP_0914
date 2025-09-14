import React, { useState, useEffect } from 'react'
import { useUser } from '../contexts/UserContext'

interface UserNFT {
  id: string
  collection_id: string
  collection_name: string
  collection_symbol: string
  kol_name: string
  kol_address: string
  collection_image_url?: string
  mint_date: string
  points: number
  level: string
  benefits: string[]
  last_activity?: string
}

const MyNFTs: React.FC = () => {
  const { user } = useUser()
  const [nfts, setNfts] = useState<UserNFT[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>('')
  const [selectedNFT, setSelectedNFT] = useState<UserNFT | null>(null)
  const [groupBy, setGroupBy] = useState<'all' | 'kol'>('all')

  useEffect(() => {
    if (user) {
      fetchMyNFTs()
    }
  }, [user])

  const fetchMyNFTs = async () => {
    try {
      setLoading(true)
      const response = await fetch('http://localhost:3001/api/nft/my-nfts', {
        credentials: 'include'
      })
      if (response.ok) {
        const data = await response.json()
        setNfts(data.data || [])
      } else if (response.status === 401) {
        setError('請先登入以查看您的NFT')
      } else {
        setError('無法載入您的NFT')
      }
    } catch (err) {
      setError('載入失敗，請檢查網路連接')
      console.error('Fetch my NFTs error:', err)
    } finally {
      setLoading(false)
    }
  }

  const groupedNFTs = groupBy === 'kol' 
    ? nfts.reduce((groups, nft) => {
        const key = nft.kol_address
        if (!groups[key]) {
          groups[key] = {
            kol_name: nft.kol_name,
            kol_address: nft.kol_address,
            nfts: []
          }
        }
        groups[key].nfts.push(nft)
        return groups
      }, {} as Record<string, { kol_name: string, kol_address: string, nfts: UserNFT[] }>)
    : null

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '60px' }}>
        <h2>🔐 請先登入</h2>
        <p>您需要連接錢包並登入才能查看您的NFT會員</p>
        <button
          onClick={() => window.location.href = '/'}
          style={{
            background: '#007bff',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '6px',
            fontSize: '16px',
            cursor: 'pointer',
            marginTop: '20px'
          }}
        >
          返回首頁
        </button>
      </div>
    )
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '60px' }}>
        <div style={{
          width: '60px',
          height: '60px',
          border: '6px solid #f3f3f3',
          borderTop: '6px solid #6f42c1',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
          margin: '0 auto 20px'
        }}></div>
        <h2>載入我的NFT中...</h2>
        <p>正在從區塊鏈同步您的NFT數據</p>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      <header style={{ marginBottom: '30px' }}>
        <h1>👤 我的NFT會員</h1>
        <p>管理您的Web3會員身份和特權</p>
        <div style={{ color: '#6c757d', fontSize: '14px', marginTop: '10px' }}>
          <span>錢包地址: {user.wallet_address?.slice(0, 10)}...{user.wallet_address?.slice(-8)}</span>
          <span style={{ marginLeft: '20px' }}>用戶角色: {user.role}</span>
        </div>
      </header>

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

      {/* 統計概覽 */}
      <div style={{
        background: 'linear-gradient(135deg, #6f42c1 0%, #007bff 100%)',
        color: 'white',
        padding: '25px',
        borderRadius: '12px',
        marginBottom: '30px'
      }}>
        <h2>📊 我的NFT概覽</h2>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '20px',
          marginTop: '20px'
        }}>
          <div style={{ textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 5px 0', fontSize: '28px' }}>{nfts.length}</h3>
            <p style={{ margin: 0, opacity: 0.9 }}>總NFT數量</p>
          </div>
          <div style={{ textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 5px 0', fontSize: '28px' }}>
              {new Set(nfts.map(nft => nft.kol_address)).size}
            </h3>
            <p style={{ margin: 0, opacity: 0.9 }}>追蹤KOL數</p>
          </div>
          <div style={{ textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 5px 0', fontSize: '28px' }}>
              {nfts.reduce((sum, nft) => sum + nft.points, 0)}
            </h3>
            <p style={{ margin: 0, opacity: 0.9 }}>總積分</p>
          </div>
          <div style={{ textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 5px 0', fontSize: '28px' }}>
              {new Set(nfts.map(nft => nft.collection_id)).size}
            </h3>
            <p style={{ margin: 0, opacity: 0.9 }}>Collection數</p>
          </div>
        </div>
      </div>

      {/* 操作按鈕 */}
      <div style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
          <button
            onClick={fetchMyNFTs}
            style={{
              background: '#28a745',
              color: 'white',
              border: 'none',
              padding: '10px 20px',
              borderRadius: '6px',
              fontSize: '14px',
              cursor: 'pointer'
            }}
          >
            🔄 重新載入
          </button>
          
          <button
            onClick={() => window.location.href = '/marketplace'}
            style={{
              background: '#ff9800',
              color: 'white',
              border: 'none',
              padding: '10px 20px',
              borderRadius: '6px',
              fontSize: '14px',
              cursor: 'pointer'
            }}
          >
            🛒 前往市場
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '14px', color: '#6c757d' }}>檢視方式:</span>
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as 'all' | 'kol')}
              style={{
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '14px'
              }}
            >
              <option value="all">所有NFT</option>
              <option value="kol">依KOL分組</option>
            </select>
          </div>
        </div>
      </div>

      {/* NFT 列表 */}
      {nfts.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px',
          background: '#f8f9fa',
          borderRadius: '12px'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '20px' }}>🎭</div>
          <h3>尚未擁有任何NFT會員</h3>
          <p>探索市場，加入您喜愛的KOL社群</p>
          <button
            onClick={() => window.location.href = '/marketplace'}
            style={{
              background: '#007bff',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '6px',
              fontSize: '16px',
              cursor: 'pointer',
              marginTop: '15px'
            }}
          >
            🛒 前往NFT市場
          </button>
        </div>
      ) : (
        <>
          {groupBy === 'all' ? (
            // 所有NFT列表視圖
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
              {nfts.map((nft) => (
                <div
                  key={nft.id}
                  style={{
                    background: 'white',
                    border: '2px solid #e9ecef',
                    borderRadius: '12px',
                    padding: '20px',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                  onClick={() => setSelectedNFT(nft)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#6f42c1'
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(111,66,193,0.15)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#e9ecef'
                    e.currentTarget.style.boxShadow = '0 4px 6px rgba(0,0,0,0.1)'
                  }}
                >
                  <div style={{ marginBottom: '15px' }}>
                    <h4 style={{ margin: '0 0 8px 0', color: '#343a40', display: 'flex', alignItems: 'center' }}>
                      <span style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: 'linear-gradient(45deg, #6f42c1, #007bff)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '12px',
                        fontWeight: 'bold',
                        marginRight: '10px'
                      }}>
                        NFT
                      </span>
                      {nft.collection_name}
                    </h4>
                    <p style={{ margin: '0 0 5px 0', color: '#6c757d', fontSize: '13px' }}>
                      {nft.collection_symbol} • {nft.kol_name}
                    </p>
                    <p style={{ margin: 0, color: '#6c757d', fontSize: '12px' }}>
                      KOL: {nft.kol_address.slice(0, 10)}...{nft.kol_address.slice(-8)}
                    </p>
                  </div>
                  
                  <div style={{ 
                    background: '#f8f9fa', 
                    padding: '12px', 
                    borderRadius: '6px',
                    marginBottom: '15px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                      <span style={{ fontSize: '13px', color: '#6c757d' }}>積分:</span>
                      <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#28a745' }}>
                        {nft.points}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                      <span style={{ fontSize: '13px', color: '#6c757d' }}>等級:</span>
                      <span style={{ fontSize: '13px', fontWeight: 'bold' }}>
                        {nft.level}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '13px', color: '#6c757d' }}>鑄造日期:</span>
                      <span style={{ fontSize: '13px' }}>
                        {nft.mint_date}
                      </span>
                    </div>
                  </div>
                  
                  {nft.benefits && nft.benefits.length > 0 && (
                    <div style={{ marginBottom: '10px' }}>
                      <p style={{ fontSize: '13px', color: '#6c757d', marginBottom: '5px' }}>會員權益:</p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {nft.benefits.slice(0, 3).map((benefit, index) => (
                          <span
                            key={index}
                            style={{
                              background: '#e9ecef',
                              padding: '2px 8px',
                              borderRadius: '12px',
                              fontSize: '11px',
                              color: '#495057'
                            }}
                          >
                            {benefit}
                          </span>
                        ))}
                        {nft.benefits.length > 3 && (
                          <span style={{ fontSize: '11px', color: '#6c757d' }}>
                            +{nft.benefits.length - 3}項
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  
                  <button
                    style={{
                      width: '100%',
                      background: '#6f42c1',
                      color: 'white',
                      border: 'none',
                      padding: '8px',
                      borderRadius: '4px',
                      fontSize: '13px',
                      cursor: 'pointer'
                    }}
                  >
                    查看詳情
                  </button>
                </div>
              ))}
            </div>
          ) : (
            // 按KOL分組視圖
            <div>
              {Object.entries(groupedNFTs!).map(([kolAddress, kolData]) => (
                <div
                  key={kolAddress}
                  style={{
                    background: 'white',
                    border: '1px solid #dee2e6',
                    borderRadius: '12px',
                    padding: '25px',
                    marginBottom: '25px',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                  }}
                >
                  <div style={{ marginBottom: '20px' }}>
                    <h3 style={{ 
                      margin: '0 0 10px 0', 
                      color: '#343a40',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      <span style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '16px',
                        fontWeight: 'bold',
                        marginRight: '12px'
                      }}>
                        {kolData.kol_name.charAt(0).toUpperCase()}
                      </span>
                      {kolData.kol_name}
                    </h3>
                    <p style={{ margin: '0 0 5px 52px', color: '#6c757d', fontSize: '14px' }}>
                      {kolData.nfts.length} 個NFT會員
                    </p>
                    <p style={{ margin: '0 0 0 52px', color: '#6c757d', fontSize: '12px' }}>
                      {kolAddress.slice(0, 10)}...{kolAddress.slice(-8)}
                    </p>
                  </div>
                  
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                    gap: '15px'
                  }}>
                    {kolData.nfts.map((nft) => (
                      <div
                        key={nft.id}
                        style={{
                          background: '#f8f9fa',
                          border: '1px solid #e9ecef',
                          borderRadius: '8px',
                          padding: '15px',
                          cursor: 'pointer'
                        }}
                        onClick={() => setSelectedNFT(nft)}
                      >
                        <h5 style={{ margin: '0 0 8px 0', color: '#495057' }}>
                          {nft.collection_name}
                        </h5>
                        <p style={{ margin: '0 0 8px 0', color: '#6c757d', fontSize: '13px' }}>
                          {nft.collection_symbol} • {nft.points} 積分
                        </p>
                        <p style={{ margin: '0 0 10px 0', color: '#6c757d', fontSize: '12px' }}>
                          鑄造: {nft.mint_date}
                        </p>
                        <button
                          style={{
                            background: '#007bff',
                            color: 'white',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: '4px',
                            fontSize: '12px',
                            cursor: 'pointer'
                          }}
                        >
                          查看詳情
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* NFT詳情模態框 */}
      {selectedNFT && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}
          onClick={() => setSelectedNFT(null)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '12px',
              padding: '30px',
              maxWidth: '500px',
              width: '90%',
              maxHeight: '80%',
              overflow: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <h2 style={{ margin: '0 0 10px 0', color: '#343a40' }}>
                {selectedNFT.collection_name}
              </h2>
              <p style={{ margin: '0 0 5px 0', color: '#6c757d' }}>
                {selectedNFT.collection_symbol} • {selectedNFT.kol_name}
              </p>
              <p style={{ margin: 0, color: '#6c757d', fontSize: '14px' }}>
                NFT ID: {selectedNFT.id}
              </p>
            </div>
            
            <div style={{ marginBottom: '20px' }}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '15px',
                marginBottom: '15px'
              }}>
                <div style={{ textAlign: 'center', background: '#f8f9fa', padding: '15px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#28a745' }}>
                    {selectedNFT.points}
                  </div>
                  <div style={{ fontSize: '12px', color: '#6c757d' }}>積分</div>
                </div>
                <div style={{ textAlign: 'center', background: '#f8f9fa', padding: '15px', borderRadius: '8px' }}>
                  <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#007bff' }}>
                    {selectedNFT.level}
                  </div>
                  <div style={{ fontSize: '12px', color: '#6c757d' }}>等級</div>
                </div>
              </div>
              
              <div style={{ fontSize: '14px', color: '#6c757d', marginBottom: '10px' }}>
                鑄造時間: {selectedNFT.mint_date}
              </div>
              
              {selectedNFT.last_activity && (
                <div style={{ fontSize: '14px', color: '#6c757d', marginBottom: '15px' }}>
                  最後活動: {selectedNFT.last_activity}
                </div>
              )}
            </div>
            
            {selectedNFT.benefits && selectedNFT.benefits.length > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{ margin: '0 0 10px 0', color: '#495057' }}>會員權益</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {selectedNFT.benefits.map((benefit, index) => (
                    <span
                      key={index}
                      style={{
                        background: '#e3f2fd',
                        color: '#1976d2',
                        padding: '6px 12px',
                        borderRadius: '16px',
                        fontSize: '13px'
                      }}
                    >
                      {benefit}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            <button
              onClick={() => setSelectedNFT(null)}
              style={{
                width: '100%',
                background: '#6c757d',
                color: 'white',
                border: 'none',
                padding: '12px',
                borderRadius: '6px',
                fontSize: '16px',
                cursor: 'pointer'
              }}
            >
              關閉
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default MyNFTs