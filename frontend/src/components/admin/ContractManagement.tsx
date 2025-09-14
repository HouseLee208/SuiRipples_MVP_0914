import React, { useState, useEffect } from 'react'

interface Contract {
  id: number
  name: string
  contract_address: string
  type: 'NFT' | 'Token' | 'DeFi' | 'GameFi' | 'Other'
  status: 'active' | 'inactive' | 'deprecated'
  created_at: string
  deployed_by: string
  description: string | null
  network: string
  package_id?: string
  module_name?: string
  transaction_hash?: string
}

interface ContractStats {
  total_contracts: number
  active_contracts: number
  nft_contracts: number
  token_contracts: number
}

const ContractManagement: React.FC = () => {
  const [contracts, setContracts] = useState<Contract[]>([])
  const [stats, setStats] = useState<ContractStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'NFT' | 'Token' | 'DeFi' | 'GameFi' | 'Other'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'deprecated'>('all')
  const [showAddForm, setShowAddForm] = useState(false)
  const [newContract, setNewContract] = useState({
    name: '',
    contract_address: '',
    type: 'NFT' as Contract['type'],
    description: '',
    network: 'Sui Devnet',
    package_id: '',
    module_name: '',
    transaction_hash: ''
  })

  // Sui-specific helper functions
  const getSuiExplorerUrl = (address: string, type: 'object' | 'txblock' = 'object') => {
    const baseUrl = 'https://suiexplorer.com'
    return `${baseUrl}/${type}/${address}?network=devnet`
  }

  const formatSuiAddress = (address: string) => {
    if (!address) return ''
    if (address.length <= 20) return address
    return `${address.slice(0, 8)}...${address.slice(-8)}`
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'NFT': return '🎨'
      case 'Token': return '🪙'
      case 'DeFi': return '💰'
      case 'GameFi': return '🎮'
      case 'Other': return '📦'
      default: return '📄'
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const [contractsRes, statsRes] = await Promise.all([
        fetch('http://localhost:3001/api/contracts', {
          credentials: 'include'
        }),
        fetch('http://localhost:3001/api/contract-stats', {
          credentials: 'include'
        })
      ])

      if (!contractsRes.ok || !statsRes.ok) {
        throw new Error('Failed to fetch contract data')
      }

      const contractsData = await contractsRes.json()
      const statsData = await statsRes.json()

      if (contractsData.success) {
        setContracts(contractsData.contracts)
      }
      
      if (statsData.success) {
        setStats(statsData.stats)
      }
    } catch (error) {
      console.error('Error fetching contract data:', error)
      setError(error instanceof Error ? error.message : 'Unknown error')
      
      // Mock data for Sui Devnet demonstration
      setContracts([
        {
          id: 1,
          name: 'Sui Ripples Membership NFT',
          contract_address: '0x2::sui_ripples_nft::SuiRipplesNFT',
          type: 'NFT',
          status: 'active',
          created_at: new Date().toISOString(),
          deployed_by: 'Platform Admin',
          description: 'Main membership NFT collection for Sui Ripples platform with dynamic metadata',
          network: 'Sui Devnet',
          package_id: '0x123abc...def789',
          module_name: 'sui_ripples_nft',
          transaction_hash: '0x456def...123abc'
        },
        {
          id: 2,
          name: 'KOL Reputation Token',
          contract_address: '0x2::kol_token::KOLReputation',
          type: 'Token',
          status: 'active',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          deployed_by: 'Platform Admin',
          description: 'Reputation token for KOL performance tracking and rewards',
          network: 'Sui Devnet',
          package_id: '0x789ghi...456jkl',
          module_name: 'kol_token',
          transaction_hash: '0x012mno...789pqr'
        },
        {
          id: 3,
          name: 'Task Completion GameFi',
          contract_address: '0x2::task_game::TaskCompletion',
          type: 'GameFi',
          status: 'active',
          created_at: new Date(Date.now() - 172800000).toISOString(),
          deployed_by: 'Platform Admin',
          description: 'GameFi contract for managing user tasks and rewards distribution',
          network: 'Sui Devnet',
          package_id: '0x345stu...890vwx',
          module_name: 'task_game',
          transaction_hash: '0x678yzA...234BcD'
        }
      ])
      setStats({
        total_contracts: 3,
        active_contracts: 3,
        nft_contracts: 1,
        token_contracts: 1
      })
      setError(null)
    } finally {
      setIsLoading(false)
    }
  }

  const addContract = async () => {
    if (!newContract.name || !newContract.contract_address) {
      alert('Please fill in all required fields')
      return
    }

    try {
      const response = await fetch('http://localhost:3001/api/contracts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(newContract)
      })

      if (!response.ok) {
        throw new Error('Failed to add contract')
      }

      const data = await response.json()
      if (data.success) {
        await fetchData()
        setShowAddForm(false)
        setNewContract({
          name: '',
          contract_address: '',
          type: 'NFT',
          description: '',
          network: 'Sui Devnet',
          package_id: '',
          module_name: '',
          transaction_hash: ''
        })
      } else {
        throw new Error(data.error || 'Failed to add contract')
      }
    } catch (error) {
      console.error('Error adding contract:', error)
      alert('Error adding contract: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }

  const updateContractStatus = async (contractId: number, newStatus: Contract['status']) => {
    try {
      const response = await fetch(`http://localhost:3001/api/contracts/${contractId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ status: newStatus })
      })

      if (!response.ok) {
        throw new Error('Failed to update contract status')
      }

      const data = await response.json()
      if (data.success) {
        await fetchData()
      } else {
        throw new Error(data.error || 'Failed to update contract status')
      }
    } catch (error) {
      console.error('Error updating contract status:', error)
      alert('Error updating contract status: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }

  const filteredContracts = contracts.filter(contract => {
    const typeMatch = filter === 'all' || contract.type === filter
    const statusMatch = statusFilter === 'all' || contract.status === statusFilter
    return typeMatch && statusMatch
  })

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'NFT': return '#9c27b0'
      case 'Token': return '#4caf50'
      case 'DeFi': return '#ff9800'
      case 'GameFi': return '#e91e63'
      case 'Other': return '#607d8b'
      default: return '#666'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return '#4caf50'
      case 'inactive': return '#ff9800'
      case 'deprecated': return '#f44336'
      default: return '#666'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return '🟢'
      case 'inactive': return '🟡'
      case 'deprecated': return '🔴'
      default: return '⚪'
    }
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
        <p>正在加载合约...</p>
      </div>
    )
  }

  return (
    <div>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '20px'
      }}>
        <h2>📜 合约管理</h2>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            onClick={() => setShowAddForm(!showAddForm)}
            style={{
              background: '#4caf50',
              color: 'white',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            ➕ 添加合约
          </button>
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
            🔄 刷新
          </button>
        </div>
      </div>

      {showAddForm && (
        <div style={{
          background: 'white',
          padding: '20px',
          borderRadius: '8px',
          border: '1px solid #ddd',
          marginBottom: '20px'
        }}>
          <h3>添加新合约</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <input
              type="text"
              placeholder="合约名称 *"
              value={newContract.name}
              onChange={(e) => setNewContract({...newContract, name: e.target.value})}
              style={{
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}
            />
            <input
              type="text"
              placeholder="合约地址 *"
              value={newContract.contract_address}
              onChange={(e) => setNewContract({...newContract, contract_address: e.target.value})}
              style={{
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}
            />
            <select
              value={newContract.type}
              onChange={(e) => setNewContract({...newContract, type: e.target.value as Contract['type']})}
              style={{
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}
            >
              <option value="NFT">NFT</option>
              <option value="Token">代币</option>
              <option value="DeFi">DeFi</option>
              <option value="GameFi">游戏金融</option>
              <option value="Other">其他</option>
            </select>
            <input
              type="text"
              placeholder="网络"
              value={newContract.network}
              onChange={(e) => setNewContract({...newContract, network: e.target.value})}
              style={{
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}
            />
            <input
              type="text"
              placeholder="包ID"
              value={newContract.package_id}
              onChange={(e) => setNewContract({...newContract, package_id: e.target.value})}
              style={{
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}
            />
            <input
              type="text"
              placeholder="模块名称"
              value={newContract.module_name}
              onChange={(e) => setNewContract({...newContract, module_name: e.target.value})}
              style={{
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}
            />
          </div>
          <div style={{ marginTop: '15px' }}>
            <input
              type="text"
              placeholder="交易哈希"
              value={newContract.transaction_hash}
              onChange={(e) => setNewContract({...newContract, transaction_hash: e.target.value})}
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}
            />
          </div>
          <textarea
            placeholder="描述 (可选)"
            value={newContract.description}
            onChange={(e) => setNewContract({...newContract, description: e.target.value})}
            style={{
              width: '100%',
              padding: '8px 12px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              marginTop: '15px',
              resize: 'vertical',
              minHeight: '60px'
            }}
          />
          <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
            <button onClick={addContract} style={{
              background: '#4caf50',
              color: 'white',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '4px',
              cursor: 'pointer'
            }}>
              添加合约
            </button>
            <button onClick={() => setShowAddForm(false)} style={{
              background: '#666',
              color: 'white',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '4px',
              cursor: 'pointer'
            }}>
              取消
            </button>
          </div>
        </div>
      )}

      {stats && (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '15px',
          marginBottom: '30px'
        }}>
          <div style={{
            background: 'white',
            padding: '15px',
            borderRadius: '8px',
            border: '1px solid #ddd',
            textAlign: 'center'
          }}>
            <h3 style={{ color: '#1976d2', margin: '0 0 8px 0' }}>📊 总合约数</h3>
            <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{stats.total_contracts}</div>
          </div>
          <div style={{
            background: 'white',
            padding: '15px',
            borderRadius: '8px',
            border: '1px solid #ddd',
            textAlign: 'center'
          }}>
            <h3 style={{ color: '#4caf50', margin: '0 0 8px 0' }}>🟢 活跃</h3>
            <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{stats.active_contracts}</div>
          </div>
          <div style={{
            background: 'white',
            padding: '15px',
            borderRadius: '8px',
            border: '1px solid #ddd',
            textAlign: 'center'
          }}>
            <h3 style={{ color: '#9c27b0', margin: '0 0 8px 0' }}>🎨 NFT合约</h3>
            <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{stats.nft_contracts}</div>
          </div>
          <div style={{
            background: 'white',
            padding: '15px',
            borderRadius: '8px',
            border: '1px solid #ddd',
            textAlign: 'center'
          }}>
            <h3 style={{ color: '#4caf50', margin: '0 0 8px 0' }}>🪙 代币合约</h3>
            <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{stats.token_contracts}</div>
          </div>
        </div>
      )}

      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span>类型:</span>
          {(['all', 'NFT', 'Token', 'DeFi', 'GameFi', 'Other'] as const).map(type => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              style={{
                padding: '6px 12px',
                border: '1px solid #ddd',
                background: filter === type ? '#1976d2' : '#f5f5f5',
                color: filter === type ? 'white' : '#333',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              {type} {type !== 'all' && `(${contracts.filter(c => c.type === type).length})`}
            </button>
          ))}
          
          <span style={{ marginLeft: '20px' }}>状态:</span>
          {(['all', 'active', 'inactive', 'deprecated'] as const).map(status => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              style={{
                padding: '6px 12px',
                border: '1px solid #ddd',
                background: statusFilter === status ? '#1976d2' : '#f5f5f5',
                color: statusFilter === status ? 'white' : '#333',
                borderRadius: '4px',
                cursor: 'pointer',
                textTransform: 'capitalize'
              }}
            >
              {status} {status !== 'all' && `(${contracts.filter(c => c.status === status).length})`}
            </button>
          ))}
        </div>
      </div>

      <div style={{
        background: 'white',
        borderRadius: '8px',
        border: '1px solid #ddd',
        overflow: 'hidden'
      }}>
        {filteredContracts.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#666' }}>
            <p>未找到符合所选筛选条件的合约。</p>
          </div>
        ) : (
          filteredContracts.map((contract) => (
            <div 
              key={contract.id}
              style={{
                padding: '20px',
                borderBottom: '1px solid #eee',
                position: 'relative'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '15px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '5px' }}>
                    <h4 style={{ margin: 0, fontSize: '16px' }}>
                      {contract.name}
                    </h4>
                    <span style={{
                      background: getTypeColor(contract.type),
                      color: 'white',
                      padding: '2px 8px',
                      borderRadius: '10px',
                      fontSize: '11px',
                      fontWeight: 'bold'
                    }}>
                      {getTypeIcon(contract.type)} {contract.type}
                    </span>
                    <span style={{
                      background: getStatusColor(contract.status),
                      color: 'white',
                      padding: '2px 8px',
                      borderRadius: '10px',
                      fontSize: '11px',
                      fontWeight: 'bold'
                    }}>
                      {getStatusIcon(contract.status)} {contract.status.toUpperCase()}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#666', fontFamily: 'monospace', marginBottom: '5px' }}>
                    地址: 
                    <a 
                      href={getSuiExplorerUrl(contract.contract_address)} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      style={{ color: '#1976d2', textDecoration: 'none' }}
                      title={contract.contract_address}
                    >
                      {formatSuiAddress(contract.contract_address)} 🔗
                    </a>
                  </div>
                  {contract.package_id && (
                    <div style={{ fontSize: '12px', color: '#666', fontFamily: 'monospace', marginBottom: '5px' }}>
                      包ID: 
                      <a 
                        href={getSuiExplorerUrl(contract.package_id)} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{ color: '#1976d2', textDecoration: 'none' }}
                        title={contract.package_id}
                      >
                        {formatSuiAddress(contract.package_id)} 🔗
                      </a>
                      {contract.module_name && (
                        <span style={{ marginLeft: '10px' }}>
                          模块: <code>{contract.module_name}</code>
                        </span>
                      )}
                    </div>
                  )}
                  {contract.transaction_hash && (
                    <div style={{ fontSize: '12px', color: '#666', fontFamily: 'monospace', marginBottom: '5px' }}>
                      部署交易: 
                      <a 
                        href={getSuiExplorerUrl(contract.transaction_hash, 'txblock')} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{ color: '#1976d2', textDecoration: 'none' }}
                        title={contract.transaction_hash}
                      >
                        {formatSuiAddress(contract.transaction_hash)} 🔗
                      </a>
                    </div>
                  )}
                  <div style={{ fontSize: '12px', color: '#666' }}>
                    网络: {contract.network} | 部署时间: {new Date(contract.created_at).toLocaleDateString()}
                  </div>
                </div>
                
                <div>
                  <select
                    value={contract.status}
                    onChange={(e) => updateContractStatus(contract.id, e.target.value as Contract['status'])}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #ddd',
                      borderRadius: '3px',
                      fontSize: '11px',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="active">活跃</option>
                    <option value="inactive">非活跃</option>
                    <option value="deprecated">已弃用</option>
                  </select>
                </div>
              </div>

              {contract.description && (
                <div style={{ marginTop: '10px' }}>
                  <p style={{ 
                    margin: '5px 0', 
                    padding: '10px', 
                    background: '#f8f9fa', 
                    borderRadius: '4px', 
                    fontSize: '14px',
                    color: '#666'
                  }}>
                    {contract.description}
                  </p>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div style={{
        marginTop: '20px',
        padding: '15px',
        background: '#f8f9fa',
        borderRadius: '8px',
        border: '1px solid #dee2e6'
      }}>
        <h4>📋 合约管理指南</h4>
        <ul style={{ fontSize: '13px', color: '#666', paddingLeft: '20px', margin: '10px 0' }}>
          <li>添加新合约以跟踪已部署的智能合约</li>
          <li>根据需要更新合约状态（活跃、非活跃、已弃用）</li>
          <li>使用筛选器按类型和状态快速查找合约</li>
          <li>添加前应验证合约地址</li>
          <li>保持描述更新以便更好地管理</li>
          <li>点击地址链接可直接跳转到Sui浏览器查看详情</li>
        </ul>
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}

export default ContractManagement