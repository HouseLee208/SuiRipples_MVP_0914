import React, { useState, useEffect } from 'react'

interface KOLInteraction {
  id: number
  kol_id: number
  kol_name: string
  kol_wallet: string
  fan_wallet: string
  fan_name?: string
  interaction_type: 'login' | 'nft_mint' | 'task_complete' | 'nft_update' | 'social_share'
  interaction_data: any
  created_at: string
  nft_status?: 'pending' | 'minted' | 'updated' | 'failed'
  task_id?: number
  task_name?: string
  completion_percentage?: number
}

interface KOLStats {
  total_interactions: number
  unique_fans: number
  nft_minted: number
  tasks_completed: number
  average_completion_rate: number
}

interface KOLReportData {
  kol_id: number
  kol_name: string
  kol_wallet: string
  total_fans: number
  active_fans: number
  nft_mint_rate: number
  task_completion_rate: number
  social_engagement: number
  last_active: string
}

const KOLInteractionReport: React.FC = () => {
  const [selectedView, setSelectedView] = useState<'overview' | 'interactions' | 'kol_reports'>('overview')
  const [interactions, setInteractions] = useState<KOLInteraction[]>([])
  const [kolReports, setKolReports] = useState<KOLReportData[]>([])
  const [stats, setStats] = useState<KOLStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Filters
  const [selectedKOL, setSelectedKOL] = useState<string>('all')
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month' | 'all'>('week')
  const [interactionType, setInteractionType] = useState<string>('all')

  useEffect(() => {
    fetchData()
  }, [selectedView, selectedKOL, dateRange, interactionType])

  const fetchData = async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      // In a real implementation, these would be actual API calls
      // For now, using mock data to demonstrate the interface
      
      if (selectedView === 'overview') {
        await fetchOverviewData()
      } else if (selectedView === 'interactions') {
        await fetchInteractionData()
      } else {
        await fetchKOLReportData()
      }
    } catch (error) {
      console.error('Error fetching KOL interaction data:', error)
      setError(error instanceof Error ? error.message : 'Unknown error')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchOverviewData = async () => {
    // Mock stats data
    setStats({
      total_interactions: 2456,
      unique_fans: 342,
      nft_minted: 189,
      tasks_completed: 567,
      average_completion_rate: 78.5
    })
  }

  const fetchInteractionData = async () => {
    // Mock interaction data
    const mockInteractions: KOLInteraction[] = [
      {
        id: 1,
        kol_id: 1,
        kol_name: "CryptoInfluencer",
        kol_wallet: "0xA1B2C3...789DEF",
        fan_wallet: "0x123456...ABCDEF",
        fan_name: "Web3Explorer",
        interaction_type: "login",
        interaction_data: { login_time: new Date().toISOString() },
        created_at: new Date().toISOString(),
        nft_status: "minted"
      },
      {
        id: 2,
        kol_id: 1,
        kol_name: "CryptoInfluencer", 
        kol_wallet: "0xA1B2C3...789DEF",
        fan_wallet: "0x789ABC...123XYZ",
        interaction_type: "nft_mint",
        interaction_data: { nft_id: "SuiRipples#001", mint_tx: "0xTX123..." },
        created_at: new Date(Date.now() - 3600000).toISOString(),
        nft_status: "minted"
      },
      {
        id: 3,
        kol_id: 2,
        kol_name: "BlockchainGuru",
        kol_wallet: "0xDEF456...GHI789",
        fan_wallet: "0x456DEF...789GHI",
        fan_name: "DeFiMaster",
        interaction_type: "task_complete",
        interaction_data: { task_type: "social_share", reward: "10 KOLT" },
        created_at: new Date(Date.now() - 7200000).toISOString(),
        task_id: 101,
        task_name: "分享推文並標記好友",
        completion_percentage: 100
      }
    ]
    setInteractions(mockInteractions)
  }

  const fetchKOLReportData = async () => {
    // Mock KOL report data
    const mockKOLReports: KOLReportData[] = [
      {
        kol_id: 1,
        kol_name: "CryptoInfluencer",
        kol_wallet: "0xA1B2C3...789DEF",
        total_fans: 156,
        active_fans: 89,
        nft_mint_rate: 67.3,
        task_completion_rate: 82.1,
        social_engagement: 94.5,
        last_active: new Date().toISOString()
      },
      {
        kol_id: 2,
        kol_name: "BlockchainGuru",
        kol_wallet: "0xDEF456...GHI789",
        total_fans: 234,
        active_fans: 178,
        nft_mint_rate: 71.8,
        task_completion_rate: 76.9,
        social_engagement: 88.2,
        last_active: new Date(Date.now() - 1800000).toISOString()
      },
      {
        kol_id: 3,
        kol_name: "SuiExpert",
        kol_wallet: "0x789GHI...ABC123",
        total_fans: 98,
        active_fans: 67,
        nft_mint_rate: 54.1,
        task_completion_rate: 91.3,
        social_engagement: 76.8,
        last_active: new Date(Date.now() - 3600000).toISOString()
      }
    ]
    setKolReports(mockKOLReports)
  }

  const getInteractionIcon = (type: string) => {
    switch (type) {
      case 'login': return '🔐'
      case 'nft_mint': return '🎨'
      case 'task_complete': return '✅'
      case 'nft_update': return '🔄'
      case 'social_share': return '📱'
      default: return '📊'
    }
  }

  const getInteractionTypeText = (type: string) => {
    switch (type) {
      case 'login': return '登入互動'
      case 'nft_mint': return 'NFT鑄造'
      case 'task_complete': return '任務完成'
      case 'nft_update': return 'NFT更新'
      case 'social_share': return '社交分享'
      default: return '其他互動'
    }
  }

  const getNFTStatusColor = (status?: string) => {
    switch (status) {
      case 'pending': return '#ff9800'
      case 'minted': return '#4caf50'
      case 'updated': return '#2196f3'
      case 'failed': return '#f44336'
      default: return '#666'
    }
  }

  const formatWalletAddress = (address: string) => {
    return `${address.slice(0, 8)}...${address.slice(-6)}`
  }

  const formatPercentage = (value: number) => {
    return `${value.toFixed(1)}%`
  }

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <div style={{ 
          width: '40px', 
          height: '40px', 
          border: '4px solid #f3f3f3',
          borderTop: '4px solid #1976d2',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
          margin: '0 auto 20px'
        }} />
        <p>載入KOL互動報表...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div style={{ 
        background: '#ffeaea', 
        padding: '20px', 
        borderRadius: '8px',
        border: '1px solid #f44336'
      }}>
        <h3>❌ 載入報表失敗</h3>
        <p>{error}</p>
        <button 
          onClick={fetchData}
          style={{
            background: '#1976d2',
            color: 'white',
            border: 'none',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          🔄 重試
        </button>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '20px'
      }}>
        <h2>📊 KOL粉絲互動報表</h2>
        <button 
          onClick={fetchData}
          style={{
            background: '#1976d2',
            color: 'white',
            border: 'none',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          🔄 刷新數據
        </button>
      </div>

      {/* Tab Navigation */}
      <div style={{ 
        display: 'flex', 
        borderBottom: '2px solid #e0e0e0',
        marginBottom: '20px'
      }}>
        {[
          { key: 'overview', label: '📈 總覽統計' },
          { key: 'interactions', label: '🔄 互動詳情' },
          { key: 'kol_reports', label: '⭐ KOL報表' }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setSelectedView(tab.key as any)}
            style={{
              background: selectedView === tab.key ? '#1976d2' : 'transparent',
              color: selectedView === tab.key ? 'white' : '#666',
              border: 'none',
              padding: '12px 24px',
              cursor: 'pointer',
              borderRadius: '8px 8px 0 0',
              fontWeight: selectedView === tab.key ? 'bold' : 'normal'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div style={{
        background: '#f8f9fa',
        padding: '15px',
        borderRadius: '8px',
        marginBottom: '20px',
        display: 'flex',
        gap: '15px',
        alignItems: 'center',
        flexWrap: 'wrap'
      }}>
        <div>
          <label style={{ marginRight: '8px', fontWeight: 'bold' }}>時間範圍:</label>
          <select 
            value={dateRange} 
            onChange={(e) => setDateRange(e.target.value as any)}
            style={{ padding: '5px 10px', borderRadius: '4px', border: '1px solid #ddd' }}
          >
            <option value="today">今日</option>
            <option value="week">本週</option>
            <option value="month">本月</option>
            <option value="all">全部</option>
          </select>
        </div>
        
        <div>
          <label style={{ marginRight: '8px', fontWeight: 'bold' }}>KOL篩選:</label>
          <select 
            value={selectedKOL} 
            onChange={(e) => setSelectedKOL(e.target.value)}
            style={{ padding: '5px 10px', borderRadius: '4px', border: '1px solid #ddd' }}
          >
            <option value="all">全部KOL</option>
            <option value="1">CryptoInfluencer</option>
            <option value="2">BlockchainGuru</option>
            <option value="3">SuiExpert</option>
          </select>
        </div>

        {selectedView === 'interactions' && (
          <div>
            <label style={{ marginRight: '8px', fontWeight: 'bold' }}>互動類型:</label>
            <select 
              value={interactionType} 
              onChange={(e) => setInteractionType(e.target.value)}
              style={{ padding: '5px 10px', borderRadius: '4px', border: '1px solid #ddd' }}
            >
              <option value="all">全部類型</option>
              <option value="login">登入互動</option>
              <option value="nft_mint">NFT鑄造</option>
              <option value="task_complete">任務完成</option>
              <option value="nft_update">NFT更新</option>
              <option value="social_share">社交分享</option>
            </select>
          </div>
        )}
      </div>

      {/* Content based on selected view */}
      {selectedView === 'overview' && stats && (
        <div>
          {/* Overview Stats Cards */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '15px',
            marginBottom: '30px'
          }}>
            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid #ddd',
              textAlign: 'center'
            }}>
              <h3 style={{ color: '#1976d2', margin: '0 0 10px 0' }}>📊 總互動次數</h3>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#1976d2' }}>
                {stats.total_interactions.toLocaleString()}
              </div>
            </div>
            
            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid #ddd',
              textAlign: 'center'
            }}>
              <h3 style={{ color: '#4caf50', margin: '0 0 10px 0' }}>👥 獨立粉絲數</h3>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#4caf50' }}>
                {stats.unique_fans.toLocaleString()}
              </div>
            </div>

            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid #ddd',
              textAlign: 'center'
            }}>
              <h3 style={{ color: '#e91e63', margin: '0 0 10px 0' }}>🎨 NFT鑄造數</h3>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#e91e63' }}>
                {stats.nft_minted.toLocaleString()}
              </div>
            </div>

            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid #ddd',
              textAlign: 'center'
            }}>
              <h3 style={{ color: '#ff9800', margin: '0 0 10px 0' }}>✅ 任務完成數</h3>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#ff9800' }}>
                {stats.tasks_completed.toLocaleString()}
              </div>
            </div>

            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid #ddd',
              textAlign: 'center'
            }}>
              <h3 style={{ color: '#9c27b0', margin: '0 0 10px 0' }}>📈 平均完成率</h3>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#9c27b0' }}>
                {formatPercentage(stats.average_completion_rate)}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedView === 'interactions' && (
        <div style={{
          background: 'white',
          borderRadius: '8px',
          border: '1px solid #ddd',
          overflow: 'hidden'
        }}>
          {/* Interactions Table Header */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '60px 120px 120px 120px 100px 150px 120px 100px',
            gap: '10px',
            padding: '15px',
            background: '#f5f5f5',
            borderBottom: '1px solid #ddd',
            fontWeight: 'bold',
            fontSize: '14px'
          }}>
            <div>類型</div>
            <div>KOL名稱</div>
            <div>KOL錢包</div>
            <div>粉絲錢包</div>
            <div>NFT狀態</div>
            <div>任務資訊</div>
            <div>完成度</div>
            <div>時間</div>
          </div>

          {/* Interactions Table Body */}
          {interactions.map((interaction) => (
            <div 
              key={interaction.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '60px 120px 120px 120px 100px 150px 120px 100px',
                gap: '10px',
                padding: '15px',
                borderBottom: '1px solid #eee',
                alignItems: 'center',
                fontSize: '13px'
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '16px' }}>
                  {getInteractionIcon(interaction.interaction_type)}
                </span>
                <div style={{ fontSize: '10px', marginTop: '2px' }}>
                  {getInteractionTypeText(interaction.interaction_type)}
                </div>
              </div>
              
              <div style={{ fontWeight: 'bold' }}>{interaction.kol_name}</div>
              
              <div style={{ fontFamily: 'monospace', fontSize: '11px' }}>
                {formatWalletAddress(interaction.kol_wallet)}
              </div>
              
              <div style={{ fontFamily: 'monospace', fontSize: '11px' }}>
                {formatWalletAddress(interaction.fan_wallet)}
                {interaction.fan_name && (
                  <div style={{ fontSize: '10px', color: '#666' }}>
                    {interaction.fan_name}
                  </div>
                )}
              </div>

              <div>
                {interaction.nft_status && (
                  <span style={{
                    background: getNFTStatusColor(interaction.nft_status),
                    color: 'white',
                    padding: '2px 6px',
                    borderRadius: '12px',
                    fontSize: '10px'
                  }}>
                    {interaction.nft_status}
                  </span>
                )}
              </div>

              <div>
                {interaction.task_name && (
                  <div style={{ fontSize: '11px' }}>
                    {interaction.task_name}
                  </div>
                )}
              </div>

              <div>
                {interaction.completion_percentage !== undefined && (
                  <div style={{
                    background: '#e0e0e0',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    height: '8px',
                    position: 'relative'
                  }}>
                    <div style={{
                      background: '#4caf50',
                      width: `${interaction.completion_percentage}%`,
                      height: '100%'
                    }} />
                    <div style={{ fontSize: '10px', marginTop: '2px' }}>
                      {formatPercentage(interaction.completion_percentage)}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ fontSize: '11px' }}>
                {new Date(interaction.created_at).toLocaleString('zh-TW')}
              </div>
            </div>
          ))}

          {interactions.length === 0 && (
            <div style={{ 
              textAlign: 'center', 
              padding: '40px',
              color: '#666'
            }}>
              目前沒有符合條件的互動記錄
            </div>
          )}
        </div>
      )}

      {selectedView === 'kol_reports' && (
        <div style={{
          background: 'white',
          borderRadius: '8px',
          border: '1px solid #ddd',
          overflow: 'hidden'
        }}>
          {/* KOL Reports Table Header */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '150px 120px 80px 80px 100px 100px 100px 120px',
            gap: '10px',
            padding: '15px',
            background: '#f5f5f5',
            borderBottom: '1px solid #ddd',
            fontWeight: 'bold',
            fontSize: '14px'
          }}>
            <div>KOL資訊</div>
            <div>錢包地址</div>
            <div>總粉絲</div>
            <div>活躍粉絲</div>
            <div>NFT鑄造率</div>
            <div>任務完成率</div>
            <div>社交互動</div>
            <div>最後活躍</div>
          </div>

          {/* KOL Reports Table Body */}
          {kolReports.map((kol) => (
            <div 
              key={kol.kol_id}
              style={{
                display: 'grid',
                gridTemplateColumns: '150px 120px 80px 80px 100px 100px 100px 120px',
                gap: '10px',
                padding: '15px',
                borderBottom: '1px solid #eee',
                alignItems: 'center',
                fontSize: '13px'
              }}
            >
              <div>
                <div style={{ fontWeight: 'bold' }}>{kol.kol_name}</div>
                <div style={{ fontSize: '11px', color: '#666' }}>ID: {kol.kol_id}</div>
              </div>
              
              <div style={{ fontFamily: 'monospace', fontSize: '11px' }}>
                {formatWalletAddress(kol.kol_wallet)}
              </div>
              
              <div style={{ textAlign: 'center', fontWeight: 'bold' }}>
                {kol.total_fans}
              </div>
              
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 'bold', color: '#4caf50' }}>
                  {kol.active_fans}
                </div>
                <div style={{ fontSize: '10px', color: '#666' }}>
                  {formatPercentage((kol.active_fans / kol.total_fans) * 100)}
                </div>
              </div>

              <div style={{ textAlign: 'center' }}>
                <div style={{
                  background: kol.nft_mint_rate > 60 ? '#4caf50' : '#ff9800',
                  color: 'white',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '11px'
                }}>
                  {formatPercentage(kol.nft_mint_rate)}
                </div>
              </div>

              <div style={{ textAlign: 'center' }}>
                <div style={{
                  background: kol.task_completion_rate > 75 ? '#4caf50' : '#ff9800',
                  color: 'white',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '11px'
                }}>
                  {formatPercentage(kol.task_completion_rate)}
                </div>
              </div>

              <div style={{ textAlign: 'center' }}>
                <div style={{
                  background: kol.social_engagement > 80 ? '#4caf50' : '#ff9800',
                  color: 'white',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '11px'
                }}>
                  {formatPercentage(kol.social_engagement)}
                </div>
              </div>

              <div style={{ fontSize: '11px' }}>
                {new Date(kol.last_active).toLocaleString('zh-TW')}
              </div>
            </div>
          ))}

          {kolReports.length === 0 && (
            <div style={{ 
              textAlign: 'center', 
              padding: '40px',
              color: '#666'
            }}>
              目前沒有KOL報表數據
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default KOLInteractionReport