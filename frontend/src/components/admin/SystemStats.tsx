import React, { useState, useEffect } from 'react'
import { useUser } from '../../contexts/UserContext'

interface SystemStatsData {
  total_users: number
  api_version: string
  database: string
  framework: string
}

const SystemStats: React.FC = () => {
  const [stats, setStats] = useState<SystemStatsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchStats()
  }, [])

  const fetchStats = async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const response = await fetch('http://localhost:3001/api/stats', {
        credentials: 'include' // 使用session認證
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()
      if (data.success) {
        setStats(data.stats)
      } else {
        throw new Error(data.error || 'Failed to fetch stats')
      }
    } catch (error) {
      console.error('Error fetching stats:', error)
      setError(error instanceof Error ? error.message : 'Unknown error')
    } finally {
      setIsLoading(false)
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
        <p>Loading system statistics...</p>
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
        <h3>❌ Error Loading Stats</h3>
        <p>{error}</p>
        <button 
          onClick={fetchStats}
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

  const statCards = [
    {
      title: '👥 Total Users',
      value: stats?.total_users || 0,
      color: '#4caf50',
      description: 'Registered users in the platform'
    },
    {
      title: '📊 API Version',
      value: stats?.api_version || 'N/A',
      color: '#2196f3',
      description: 'Current API version'
    },
    {
      title: '💾 Database',
      value: stats?.database || 'N/A',
      color: '#ff9800',
      description: 'Database technology'
    },
    {
      title: '⚙️ Framework',
      value: stats?.framework || 'N/A',
      color: '#9c27b0',
      description: 'Backend framework'
    }
  ]

  return (
    <div>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '30px'
      }}>
        <h2>📊 System Statistics</h2>
        <button 
          onClick={fetchStats}
          style={{
            background: '#1976d2',
            color: 'white',
            border: 'none',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          🔄 Refresh
        </button>
      </div>

      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '20px',
        marginBottom: '30px'
      }}>
        {statCards.map((card, index) => (
          <div 
            key={index}
            style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid #ddd',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}
          >
            <h3 style={{ 
              margin: '0 0 10px 0',
              color: card.color,
              fontSize: '16px'
            }}>
              {card.title}
            </h3>
            <div style={{ 
              fontSize: '24px',
              fontWeight: 'bold',
              margin: '10px 0'
            }}>
              {card.value}
            </div>
            <p style={{ 
              fontSize: '12px',
              color: '#666',
              margin: '0'
            }}>
              {card.description}
            </p>
          </div>
        ))}
      </div>

      <div style={{
        background: '#f8f9fa',
        padding: '20px',
        borderRadius: '8px',
        border: '1px solid #dee2e6'
      }}>
        <h3>🔧 System Health</h3>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#4caf50', fontSize: '20px' }}>●</span>
            <span>Backend API: Online</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#4caf50', fontSize: '20px' }}>●</span>
            <span>Database: Connected</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#4caf50', fontSize: '20px' }}>●</span>
            <span>Sui Network: Devnet</span>
          </div>
        </div>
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

export default SystemStats