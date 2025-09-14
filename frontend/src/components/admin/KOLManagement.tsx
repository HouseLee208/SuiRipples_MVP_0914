import React, { useState, useEffect } from 'react'

interface KOLUser {
  id: number
  wallet_address: string
  name: string | null
  role: string
  created_at: string
  last_login: string | null
}

const KOLManagement: React.FC = () => {
  const [kolUsers, setKolUsers] = useState<KOLUser[]>([])
  const [showAddKOLForm, setShowAddKOLForm] = useState(false)
  const [newKOL, setNewKOL] = useState({ wallet_address: '', name: '' })
  const [editingKOL, setEditingKOL] = useState<KOLUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchKOLUsers()
  }, [])

  const fetchKOLUsers = async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const response = await fetch('http://localhost:3001/api/users', {
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error('Failed to fetch users')
      }

      const data = await response.json()
      if (data.success) {
        // Filter users with role='KOL'
        const kolUsers = data.users.filter((user: KOLUser) => user.role === 'KOL')
        setKolUsers(kolUsers)
      } else {
        throw new Error(data.error || 'Failed to fetch KOL users')
      }
    } catch (error) {
      console.error('Error fetching KOL users:', error)
      setError(error instanceof Error ? error.message : 'Unknown error')
    } finally {
      setIsLoading(false)
    }
  }

  const addKOL = async () => {
    if (!newKOL.wallet_address.trim()) {
      alert('錢包地址為必填項目')
      return
    }

    try {
      const response = await fetch('http://localhost:3001/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          wallet_address: newKOL.wallet_address,
          name: newKOL.name,
          role: 'KOL'
        })
      })

      const data = await response.json()
      if (data.success) {
        await fetchKOLUsers()
        setNewKOL({ wallet_address: '', name: '' })
        setShowAddKOLForm(false)
        alert('KOL新增成功！')
      } else {
        throw new Error(data.error || 'Failed to add KOL')
      }
    } catch (error) {
      console.error('Error adding KOL:', error)
      alert('新增KOL失敗: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }

  const deleteKOL = async (userId: number, userName: string) => {
    if (!confirm(`確定要刪除KOL "${userName || '未命名KOL'}" 嗎？此操作無法撤銷。`)) {
      return
    }

    try {
      const response = await fetch(`http://localhost:3001/api/users/${userId}`, {
        method: 'DELETE',
        credentials: 'include'
      })

      const data = await response.json()
      if (data.success) {
        await fetchKOLUsers()
        alert('KOL刪除成功！')
      } else {
        throw new Error(data.error || 'Failed to delete KOL')
      }
    } catch (error) {
      console.error('Error deleting KOL:', error)
      alert('刪除KOL失敗: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }

  const updateKOLName = async (userId: number, newName: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/users/${userId}/name`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ name: newName })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()
      if (data.success) {
        await fetchKOLUsers()
        setEditingKOL(null)
      } else {
        throw new Error(data.error || 'Failed to update KOL name')
      }
    } catch (error) {
      console.error('Error updating KOL name:', error)
      alert('更新KOL名稱失敗: ' + (error instanceof Error ? error.message : 'Unknown error'))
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
        <p>載入KOL用戶資料中...</p>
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
        <h3>❌ 載入KOL資料錯誤</h3>
        <p>{error}</p>
        <button 
          onClick={fetchKOLUsers}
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
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '20px'
      }}>
        <h2>⭐ KOL管理</h2>
        <button 
          onClick={fetchKOLUsers}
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

      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '20px'
      }}>
        <h3>⭐ 合格KOL清單管理</h3>
        <button 
          onClick={() => setShowAddKOLForm(!showAddKOLForm)}
          style={{
            background: '#4caf50',
            color: 'white',
            border: 'none',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          ➕ 新增KOL
        </button>
      </div>

      {/* Add KOL Form */}
      {showAddKOLForm && (
        <div style={{
          background: '#f8f9fa',
          border: '1px solid #ddd',
          borderRadius: '8px',
          padding: '20px',
          marginBottom: '20px'
        }}>
          <h4>➕ 新增KOL</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '10px', alignItems: 'end' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>錢包地址 *</label>
              <input
                type="text"
                placeholder="0x..."
                value={newKOL.wallet_address}
                onChange={(e) => setNewKOL({ ...newKOL, wallet_address: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>KOL名稱</label>
              <input
                type="text"
                placeholder="KOL名稱（選填）"
                value={newKOL.name}
                onChange={(e) => setNewKOL({ ...newKOL, name: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button 
                onClick={addKOL}
                style={{
                  background: '#4caf50',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                ✅ 確認新增
              </button>
              <button 
                onClick={() => {
                  setShowAddKOLForm(false)
                  setNewKOL({ wallet_address: '', name: '' })
                }}
                style={{
                  background: '#f44336',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                ❌ 取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KOL Statistics */}
      <div style={{
        background: '#f8f9fa',
        border: '1px solid #ddd',
        borderRadius: '8px',
        padding: '15px',
        marginBottom: '20px',
        textAlign: 'center'
      }}>
        <h4 style={{ margin: '0 0 10px 0', color: '#1976d2' }}>📊 KOL統計</h4>
        <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#4caf50' }}>
          {kolUsers.length} 位合格KOL
        </div>
      </div>

      {/* KOL List */}
      <div style={{
        background: 'white',
        borderRadius: '8px',
        border: '1px solid #ddd',
        overflow: 'hidden'
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: '60px 200px 150px 120px 150px 120px 120px',
          gap: '10px',
          padding: '15px',
          background: '#f5f5f5',
          borderBottom: '1px solid #ddd',
          fontWeight: 'bold',
          fontSize: '14px'
        }}>
          <div>ID</div>
          <div>錢包地址</div>
          <div>用戶名稱</div>
          <div>角色</div>
          <div>創建時間</div>
          <div>最後登入</div>
          <div>操作</div>
        </div>

        {kolUsers.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#666' }}>
            <p>目前沒有合格的KOL用戶。</p>
          </div>
        ) : (
          kolUsers.map((kol) => (
            <div 
              key={kol.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '60px 200px 150px 120px 150px 120px 120px',
                gap: '10px',
                padding: '15px',
                borderBottom: '1px solid #eee',
                alignItems: 'center',
                fontSize: '13px'
              }}
            >
              <div>{kol.id}</div>
              <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                {kol.wallet_address.slice(0, 8)}...{kol.wallet_address.slice(-6)}
              </div>
              <div>
                {editingKOL?.id === kol.id ? (
                  <input
                    type="text"
                    defaultValue={kol.name || ''}
                    onBlur={(e) => {
                      if (e.target.value !== kol.name) {
                        updateKOLName(kol.id, e.target.value)
                      } else {
                        setEditingKOL(null)
                      }
                    }}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        updateKOLName(kol.id, e.currentTarget.value)
                      } else if (e.key === 'Escape') {
                        setEditingKOL(null)
                      }
                    }}
                    style={{
                      width: '140px',
                      padding: '4px 6px',
                      border: '1px solid #ddd',
                      borderRadius: '3px',
                      fontSize: '12px'
                    }}
                    autoFocus
                  />
                ) : (
                  <span 
                    onClick={() => setEditingKOL(kol)}
                    style={{ cursor: 'pointer' }}
                    title="點擊編輯"
                  >
                    {kol.name || '未設定'}
                  </span>
                )}
              </div>
              <div style={{ 
                color: kol.role === '超級管理員' ? '#e91e63' : '#1976d2',
                fontWeight: 'bold'
              }}>
                {kol.role}
              </div>
              <div style={{ fontSize: '12px', color: '#666' }}>
                {new Date(kol.created_at).toLocaleDateString('zh-TW')}
              </div>
              <div style={{ fontSize: '12px', color: kol.last_login ? '#4caf50' : '#f44336' }}>
                {kol.last_login ? (() => {
                  const date = new Date(kol.last_login);
                  return date.toLocaleString('zh-TW', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false,
                    timeZone: 'Asia/Taipei'
                  });
                })() : '未登入'}
              </div>
              <div>
                <button
                  onClick={() => deleteKOL(kol.id, kol.name || kol.wallet_address)}
                  style={{
                    background: '#f44336',
                    color: 'white',
                    border: 'none',
                    padding: '4px 8px',
                    borderRadius: '3px',
                    cursor: 'pointer',
                    fontSize: '11px'
                  }}
                  title="刪除KOL"
                >
                  🗑️ 刪除
                </button>
              </div>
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
        <h4>📋 KOL清單管理說明</h4>
        <ul style={{ fontSize: '13px', color: '#666', paddingLeft: '20px', margin: '10px 0' }}>
          <li>點擊用戶名稱可進行即時編輯</li>
          <li>可直接新增KOL用戶，無需經過申請流程</li>
          <li>刪除KOL將移除其帳戶及所有相關數據</li>
          <li>KOL用戶享有發起波紋活動的特殊權限</li>
          <li>最後登入時間會在用戶透過SIWS成功認證時更新</li>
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

export default KOLManagement