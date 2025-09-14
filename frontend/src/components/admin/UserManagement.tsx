import React, { useState, useEffect } from 'react'
import { useUser } from '../../contexts/UserContext'

interface UserData {
  id: number
  wallet_address: string
  name: string | null
  role: string
  created_at: string
  last_login: string | null
}

const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<UserData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingUser, setEditingUser] = useState<UserData | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [newUser, setNewUser] = useState({ wallet_address: '', name: '', role: 'user' })

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const response = await fetch('http://localhost:3001/api/users', {
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include' // 使用session認證
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()
      if (data.success) {
        console.log('🔍 Frontend: Users API response received:', {
          total_users: data.users.length,
          first_user_last_login: data.users[0]?.last_login,
          first_user_wallet: data.users[0]?.wallet_address
        });
        setUsers(data.users)
      } else {
        throw new Error(data.error || 'Failed to fetch users')
      }
    } catch (error) {
      console.error('Error fetching users:', error)
      setError(error instanceof Error ? error.message : 'Unknown error')
    } finally {
      setIsLoading(false)
    }
  }

  const updateUserRole = async (userId: number, newRole: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/users/${userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ role: newRole })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()
      if (data.success) {
        await fetchUsers()
        setEditingUser(null)
      } else {
        throw new Error(data.error || 'Failed to update user role')
      }
    } catch (error) {
      console.error('Error updating user role:', error)
      alert('Error updating user role: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }

  const updateUserName = async (userId: number, newName: string) => {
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
        await fetchUsers()
        setEditingUser(null)
      } else {
        throw new Error(data.error || 'Failed to update user name')
      }
    } catch (error) {
      console.error('Error updating user name:', error)
      alert('Error updating user name: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }

  const addUser = async () => {
    if (!newUser.wallet_address.trim()) {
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
        body: JSON.stringify(newUser)
      })

      const data = await response.json()
      if (data.success) {
        await fetchUsers()
        setNewUser({ wallet_address: '', name: '', role: 'user' })
        setShowAddForm(false)
        alert('用戶新增成功！')
      } else {
        throw new Error(data.error || 'Failed to add user')
      }
    } catch (error) {
      console.error('Error adding user:', error)
      alert('新增用戶失敗: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }

  const deleteUser = async (userId: number, userName: string) => {
    if (!confirm(`確定要刪除用戶 "${userName || '未命名用戶'}" 嗎？此操作無法撤銷。`)) {
      return
    }

    try {
      const response = await fetch(`http://localhost:3001/api/users/${userId}`, {
        method: 'DELETE',
        credentials: 'include'
      })

      const data = await response.json()
      if (data.success) {
        await fetchUsers()
        alert('用戶刪除成功！')
      } else {
        throw new Error(data.error || 'Failed to delete user')
      }
    } catch (error) {
      console.error('Error deleting user:', error)
      alert('刪除用戶失敗: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  }

  const filteredUsers = users.filter(user => 
    user.wallet_address.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (user.name && user.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
    user.role.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getRoleColor = (role: string) => {
    switch (role) {
      case '超級管理員': return '#e91e63'
      case 'admin': return '#ff9800'
      case 'KOL': return '#9c27b0'
      default: return '#4caf50'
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
        <p>Loading users...</p>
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
        <h3>❌ Error Loading Users</h3>
        <p>{error}</p>
        <button 
          onClick={fetchUsers}
          style={{
            background: '#1976d2',
            color: 'white',
            border: 'none',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          🔄 Retry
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
        <h2>👥 平台管理員清單管理</h2>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="搜尋用戶..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              padding: '8px 12px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '14px'
            }}
          />
          <button 
            onClick={fetchUsers}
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
            ➕ 新增用戶
          </button>
        </div>
      </div>

      {/* 新增用戶表單 */}
      {showAddForm && (
        <div style={{
          background: '#f8f9fa',
          border: '1px solid #ddd',
          borderRadius: '8px',
          padding: '20px',
          marginBottom: '20px'
        }}>
          <h3>➕ 新增用戶</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '10px', alignItems: 'end' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>錢包地址 *</label>
              <input
                type="text"
                placeholder="0x..."
                value={newUser.wallet_address}
                onChange={(e) => setNewUser({ ...newUser, wallet_address: e.target.value })}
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
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>用戶名稱</label>
              <input
                type="text"
                placeholder="用戶名稱（選填）"
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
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
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>角色</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              >
                <option value="user">一般用戶</option>
                <option value="KOL">KOL</option>
                <option value="admin">管理員</option>
                <option value="超級管理員">超級管理員</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button 
                onClick={addUser}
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
                  setShowAddForm(false)
                  setNewUser({ wallet_address: '', name: '', role: 'user' })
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

      <div style={{
        background: 'white',
        borderRadius: '8px',
        border: '1px solid #ddd',
        overflow: 'hidden'
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: '60px 200px 150px 120px 150px 150px 160px',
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

        {filteredUsers.map((user) => (
          <div 
            key={user.id}
            style={{
              display: 'grid',
              gridTemplateColumns: '60px 200px 150px 120px 150px 150px 160px',
              gap: '10px',
              padding: '15px',
              borderBottom: '1px solid #eee',
              alignItems: 'center',
              fontSize: '13px'
            }}
          >
            <div>{user.id}</div>
            <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>
              {user.wallet_address.slice(0, 8)}...{user.wallet_address.slice(-6)}
            </div>
            <div>
              {editingUser?.id === user.id ? (
                <input
                  type="text"
                  defaultValue={user.name || ''}
                  onBlur={(e) => {
                    if (e.target.value !== user.name) {
                      updateUserName(user.id, e.target.value)
                    } else {
                      setEditingUser(null)
                    }
                  }}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      updateUserName(user.id, e.currentTarget.value)
                    } else if (e.key === 'Escape') {
                      setEditingUser(null)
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
                  onClick={() => setEditingUser(user)}
                  style={{ cursor: 'pointer' }}
                  title="Click to edit"
                >
                  {user.name || '未設定'}
                </span>
              )}
            </div>
            <div>
              <span style={{
                background: getRoleColor(user.role),
                color: 'white',
                padding: '3px 8px',
                borderRadius: '12px',
                fontSize: '11px',
                fontWeight: 'bold'
              }}>
                {user.role}
              </span>
            </div>
            <div style={{ fontSize: '12px', color: '#666' }}>
              {new Date(user.created_at).toLocaleDateString()}
            </div>
            <div style={{ fontSize: '12px', color: user.last_login ? '#4caf50' : '#f44336' }}>
              {user.last_login ? (() => {
                const date = new Date(user.last_login);
                const formattedTime = date.toLocaleString('zh-TW', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false,
                  timeZone: 'Asia/Taipei'
                });
                console.log('🕐 Frontend: Rendering time for user', user.wallet_address, {
                  raw_last_login: user.last_login,
                  parsed_date: date,
                  formatted_time: formattedTime,
                  date_valueOf: date.valueOf()
                });
                return formattedTime;
              })() : '未登入'}
            </div>
            <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
              <select
                value={user.role}
                onChange={(e) => updateUserRole(user.id, e.target.value)}
                style={{
                  padding: '3px 6px',
                  border: '1px solid #ddd',
                  borderRadius: '3px',
                  fontSize: '10px',
                  cursor: 'pointer',
                  width: '70px'
                }}
                disabled={user.role === '超級管理員'}
              >
                <option value="user">用戶</option>
                <option value="KOL">KOL</option>
                <option value="admin">管理</option>
                <option value="超級管理員" disabled>超管</option>
              </select>
              {user.role !== '超級管理員' && (
                <button
                  onClick={() => deleteUser(user.id, user.name || user.wallet_address)}
                  style={{
                    background: '#f44336',
                    color: 'white',
                    border: 'none',
                    padding: '2px 6px',
                    borderRadius: '3px',
                    cursor: 'pointer',
                    fontSize: '10px',
                    lineHeight: '1'
                  }}
                  title="刪除用戶"
                >
                  🗑️
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {filteredUsers.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '40px',
          color: '#666'
        }}>
          <p>No users found matching your search.</p>
        </div>
      )}

      <div style={{
        marginTop: '20px',
        padding: '15px',
        background: '#f8f9fa',
        borderRadius: '8px',
        border: '1px solid #dee2e6'
      }}>
        <h4>📋 User Management Guide</h4>
        <ul style={{ fontSize: '13px', color: '#666', paddingLeft: '20px' }}>
          <li>Click on a user's name to edit it inline</li>
          <li>Use the dropdown to change user roles (except for Super Admin)</li>
          <li>Search by wallet address, name, or role</li>
          <li>Role colors: <span style={{color: '#e91e63'}}>Super Admin</span>, <span style={{color: '#ff9800'}}>Admin</span>, <span style={{color: '#9c27b0'}}>KOL</span>, <span style={{color: '#4caf50'}}>User</span></li>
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

export default UserManagement