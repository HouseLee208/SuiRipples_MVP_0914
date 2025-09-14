import React, { useState, useEffect } from 'react'
import { useUser } from '../contexts/UserContext'
import UserManagement from '../components/admin/UserManagement'
import KOLManagement from '../components/admin/KOLManagement'
import SystemStats from '../components/admin/SystemStats'
import ContractManagement from '../components/admin/ContractManagement'
import KOLInteractionReport from '../components/admin/KOLInteractionReport'

const AdminDashboard: React.FC = () => {
  const { user, isAdmin, isSuperAdmin, isLoading } = useUser()
  const [activeTab, setActiveTab] = useState('stats')

  // 調試信息
  useEffect(() => {
    console.log('🔍 AdminDashboard - UserContext狀態:', {
      user,
      isAdmin: isAdmin(),
      isLoading,
      localStorage_token: localStorage.getItem('sui_ripples_token'),
      localStorage_user: localStorage.getItem('sui_ripples_user')
    })
  }, [user, isLoading])

  // 顯示載入狀態
  if (isLoading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <h2>Loading...</h2>
        <p>Checking administrator privileges...</p>
      </div>
    )
  }

  // 檢查權限
  if (!user || !isAdmin()) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <h2>🚫 Access Denied</h2>
        <p>You need administrator privileges to access this page.</p>
        <p>Current user: {user ? `${user.name} (${user.role})` : 'Not logged in'}</p>
      </div>
    )
  }

  const tabs = [
    { id: 'stats', label: '📊 系統統計', component: SystemStats },
    { id: 'users', label: '👥 用戶管理', component: UserManagement },
    { id: 'kols', label: '⭐ KOL管理', component: KOLManagement },
    { id: 'reports', label: '📊 KOL互動報表', component: KOLInteractionReport },
    { id: 'contracts', label: '📜 合約管理', component: ContractManagement }
  ]

  const ActiveComponent = tabs.find(tab => tab.id === activeTab)?.component || SystemStats

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      <header style={{ marginBottom: '30px' }}>
        <h1>🛡️ 管理員控制台</h1>
        <p>歡迎，{user.name || '管理員'} ({user.role})</p>
        <p style={{ fontSize: '14px', color: '#666' }}>
          Wallet: {user.wallet_address.slice(0, 10)}...{user.wallet_address.slice(-8)}
        </p>
      </header>

      {/* 標籤導航 */}
      <nav style={{ marginBottom: '30px' }}>
        <div style={{ 
          display: 'flex', 
          gap: '10px', 
          borderBottom: '2px solid #eee',
          paddingBottom: '10px' 
        }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '10px 20px',
                border: 'none',
                background: activeTab === tab.id ? '#1976d2' : '#f5f5f5',
                color: activeTab === tab.id ? 'white' : '#333',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: activeTab === tab.id ? 'bold' : 'normal',
                transition: 'all 0.2s'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {/* 內容區域 */}
      <main>
        <ActiveComponent />
      </main>
    </div>
  )
}

export default AdminDashboard