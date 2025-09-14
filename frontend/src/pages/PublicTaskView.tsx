import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useUser } from '../contexts/UserContext'

interface TaskData {
  task: {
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
    expires_at: string
  }
  user_participation?: {
    status: string
    verification_results: {
      like: boolean
      comment: boolean
      subscribe: boolean
    }
    points_earned: number
    verification_time: string
  }
}

const PublicTaskView: React.FC = () => {
  const { taskId } = useParams<{ taskId: string }>()
  const { user } = useUser()
  const [taskData, setTaskData] = useState<TaskData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [participating, setParticipating] = useState(false)

  useEffect(() => {
    if (taskId) {
      fetchTaskData()
    }
  }, [taskId, user])

  const fetchTaskData = async () => {
    try {
      setLoading(true)
      const response = await fetch(`http://localhost:3001/api/tasks/${taskId}`, {
        credentials: 'include'
      })
      
      if (response.ok) {
        const data = await response.json()
        setTaskData(data.data)
      } else if (response.status === 404) {
        setError('找不到該任務')
      } else if (response.status === 410) {
        setError('該任務已過期或停用')
      } else {
        setError('無法載入任務資訊')
      }
    } catch (err) {
      setError('網路錯誤，請稍後再試')
    } finally {
      setLoading(false)
    }
  }

  const startVerification = async () => {
    if (!user) {
      alert('請先連接錢包並登入')
      return
    }

    try {
      setParticipating(true)
      const response = await fetch(`http://localhost:3001/api/tasks/${taskId}/start-verification`, {
        method: 'POST',
        credentials: 'include'
      })

      if (response.ok) {
        const data = await response.json()
        const authWindow = window.open(
          data.data.auth_url,
          'youtube_auth',
          'width=600,height=600,scrollbars=yes,resizable=yes'
        )

        const checkClosed = setInterval(() => {
          if (authWindow?.closed) {
            clearInterval(checkClosed)
            setParticipating(false)
            fetchTaskData() // 重新載入以獲取最新狀態
          }
        }, 1000)

      } else {
        const errorData = await response.json()
        setError(errorData.error || '無法啟動驗證流程')
        setParticipating(false)
      }
    } catch (err) {
      setError('網路錯誤，請稍後再試')
      setParticipating(false)
    }
  }

  if (loading) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '20px' }}>⏳</div>
          <p style={{ fontSize: '18px' }}>載入任務資訊中...</p>
        </div>
      </div>
    )
  }

  if (error || !taskData) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: '20px'
      }}>
        <div style={{ 
          textAlign: 'center',
          background: 'rgba(255,255,255,0.1)',
          padding: '40px',
          borderRadius: '16px',
          backdropFilter: 'blur(10px)',
          maxWidth: '500px'
        }}>
          <div style={{ fontSize: '64px', marginBottom: '20px' }}>❌</div>
          <h2>{error || '找不到任務'}</h2>
          <p>該任務可能不存在、已過期或已停用</p>
        </div>
      </div>
    )
  }

  const isExpired = new Date(taskData.task.expires_at) < new Date()
  const hasUserParticipated = !!taskData.user_participation
  const canParticipate = user && !hasUserParticipated && !isExpired

  return (
    <div style={{ 
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px'
    }}>
      <div style={{ 
        maxWidth: '800px', 
        margin: '0 auto',
        background: 'white',
        borderRadius: '20px',
        overflow: 'hidden',
        boxShadow: '0 20px 40px rgba(0,0,0,0.1)'
      }}>
        {/* 頭部 */}
        <div style={{
          background: 'linear-gradient(45deg, #667eea, #764ba2)',
          color: 'white',
          padding: '40px',
          textAlign: 'center'
        }}>
          <h1 style={{ margin: '0 0 16px 0', fontSize: '32px' }}>
            🎯 {taskData.task.title}
          </h1>
          <p style={{ 
            margin: '0 0 20px 0', 
            fontSize: '18px', 
            opacity: 0.9,
            lineHeight: 1.5
          }}>
            {taskData.task.description}
          </p>
          <div style={{
            background: 'rgba(255,255,255,0.2)',
            padding: '16px',
            borderRadius: '12px',
            display: 'inline-block'
          }}>
            <div style={{ fontSize: '36px', fontWeight: 'bold' }}>
              {taskData.task.reward_points}
            </div>
            <div style={{ fontSize: '14px', opacity: 0.8 }}>
              獎勵積分
            </div>
          </div>
        </div>

        {/* 內容區 */}
        <div style={{ padding: '40px' }}>
          {/* 任務狀態 */}
          {hasUserParticipated && (
            <div style={{
              background: taskData.user_participation?.status === 'completed' ? '#d4edda' : 
                         taskData.user_participation?.status === 'pending' ? '#fff3cd' : '#f8d7da',
              color: taskData.user_participation?.status === 'completed' ? '#155724' : 
                     taskData.user_participation?.status === 'pending' ? '#856404' : '#721c24',
              padding: '20px',
              borderRadius: '12px',
              marginBottom: '30px',
              textAlign: 'center'
            }}>
              <h3 style={{ margin: '0 0 12px 0' }}>
                {taskData.user_participation?.status === 'completed' ? '🎉 任務已完成' : 
                 taskData.user_participation?.status === 'pending' ? '⏳ 任務進行中' : '❌ 任務失敗'}
              </h3>
              {taskData.user_participation?.status === 'completed' && (
                <div>
                  <p>獲得積分：<strong>{taskData.user_participation.points_earned}</strong></p>
                  <p style={{ fontSize: '14px', opacity: 0.8 }}>
                    完成時間：{new Date(taskData.user_participation.verification_time).toLocaleString()}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* YouTube 影片資訊 */}
          <div style={{
            background: '#f8f9fa',
            padding: '24px',
            borderRadius: '12px',
            marginBottom: '30px'
          }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#495057' }}>
              📺 目標影片
            </h3>
            <div style={{ marginBottom: '16px' }}>
              <a
                href={taskData.task.youtube_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#dc3545',
                  textDecoration: 'none',
                  fontSize: '18px',
                  fontWeight: '500',
                  display: 'block',
                  marginBottom: '8px'
                }}
              >
                {taskData.task.video_title || taskData.task.youtube_url}
              </a>
              {taskData.task.channel_title && (
                <p style={{ color: '#666', margin: 0, fontSize: '14px' }}>
                  頻道：{taskData.task.channel_title}
                </p>
              )}
            </div>
            <button
              onClick={() => window.open(taskData.task.youtube_url, '_blank')}
              style={{
                background: '#dc3545',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '16px',
                fontWeight: 'bold'
              }}
            >
              🎬 觀看影片
            </button>
          </div>

          {/* 任務要求 */}
          <div style={{
            background: '#e3f2fd',
            padding: '24px',
            borderRadius: '12px',
            marginBottom: '30px'
          }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#1565c0' }}>
              📋 完成以下互動以獲得獎勵
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              {taskData.task.verification_options.like && (
                <div style={{
                  background: hasUserParticipated && taskData.user_participation?.verification_results.like ? '#4caf50' : '#2196f3',
                  color: 'white',
                  padding: '12px 20px',
                  borderRadius: '20px',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span>👍</span>
                  <span>按讚影片</span>
                  {hasUserParticipated && taskData.user_participation?.verification_results.like && <span>✅</span>}
                </div>
              )}
              {taskData.task.verification_options.comment && (
                <div style={{
                  background: hasUserParticipated && taskData.user_participation?.verification_results.comment ? '#4caf50' : '#2196f3',
                  color: 'white',
                  padding: '12px 20px',
                  borderRadius: '20px',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span>💬</span>
                  <span>留言</span>
                  {hasUserParticipated && taskData.user_participation?.verification_results.comment && <span>✅</span>}
                </div>
              )}
              {taskData.task.verification_options.subscribe && (
                <div style={{
                  background: hasUserParticipated && taskData.user_participation?.verification_results.subscribe ? '#4caf50' : '#2196f3',
                  color: 'white',
                  padding: '12px 20px',
                  borderRadius: '20px',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span>🔔</span>
                  <span>訂閱頻道</span>
                  {hasUserParticipated && taskData.user_participation?.verification_results.subscribe && <span>✅</span>}
                </div>
              )}
            </div>
          </div>

          {/* 任務統計 */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '16px',
            marginBottom: '30px'
          }}>
            <div style={{ textAlign: 'center', padding: '20px', background: '#f8f9fa', borderRadius: '12px' }}>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#007bff' }}>
                {taskData.task.completed_participants}
              </div>
              <div style={{ color: '#666', fontSize: '14px' }}>已完成</div>
            </div>
            <div style={{ textAlign: 'center', padding: '20px', background: '#f8f9fa', borderRadius: '12px' }}>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#28a745' }}>
                {taskData.task.total_participants}
              </div>
              <div style={{ color: '#666', fontSize: '14px' }}>總參與</div>
            </div>
            <div style={{ textAlign: 'center', padding: '20px', background: '#f8f9fa', borderRadius: '12px' }}>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#ffc107' }}>
                {taskData.task.max_participants || '∞'}
              </div>
              <div style={{ color: '#666', fontSize: '14px' }}>參與限制</div>
            </div>
          </div>

          {/* 操作按鈕 */}
          <div style={{ textAlign: 'center' }}>
            {!user ? (
              <div style={{
                background: '#fff3cd',
                color: '#856404',
                padding: '20px',
                borderRadius: '12px',
                marginBottom: '20px'
              }}>
                <h4 style={{ margin: '0 0 12px 0' }}>⚠️ 需要登入</h4>
                <p>請先連接您的錢包並登入，才能參與任務並獲得獎勵</p>
              </div>
            ) : isExpired ? (
              <div style={{
                background: '#f8d7da',
                color: '#721c24',
                padding: '20px',
                borderRadius: '12px'
              }}>
                <h4 style={{ margin: '0 0 12px 0' }}>⏰ 任務已過期</h4>
                <p>此任務已於 {new Date(taskData.task.expires_at).toLocaleString()} 過期</p>
              </div>
            ) : hasUserParticipated ? (
              <div style={{
                background: '#d1ecf1',
                color: '#0c5460',
                padding: '20px',
                borderRadius: '12px'
              }}>
                <h4 style={{ margin: '0 0 12px 0' }}>ℹ️ 您已參與此任務</h4>
                <p>每位用戶只能參與一次任務</p>
              </div>
            ) : (
              <div>
                <button
                  onClick={startVerification}
                  disabled={participating}
                  style={{
                    background: participating ? '#6c757d' : 'linear-gradient(45deg, #28a745, #20c997)',
                    color: 'white',
                    border: 'none',
                    padding: '16px 32px',
                    borderRadius: '12px',
                    cursor: participating ? 'not-allowed' : 'pointer',
                    fontSize: '18px',
                    fontWeight: 'bold',
                    boxShadow: '0 4px 12px rgba(40, 167, 69, 0.3)',
                    transition: 'all 0.3s ease'
                  }}
                >
                  {participating ? '⏳ 處理中...' : '🚀 開始驗證任務'}
                </button>
                <div style={{
                  marginTop: '20px',
                  padding: '16px',
                  background: '#e9ecef',
                  borderRadius: '8px',
                  fontSize: '14px',
                  color: '#495057'
                }}>
                  <strong>💡 操作流程：</strong>
                  <ol style={{ margin: '8px 0 0 0', paddingLeft: '20px', textAlign: 'left' }}>
                    <li>點擊「開始驗證任務」按鈕</li>
                    <li>在新視窗中登入 Google 帳號並授權</li>
                    <li>返回 YouTube 完成所需的互動（按讚/留言/訂閱）</li>
                    <li>關閉授權視窗，系統將自動驗證並發放獎勵</li>
                  </ol>
                </div>
              </div>
            )}
          </div>

          {/* 任務資訊 */}
          <div style={{
            marginTop: '30px',
            padding: '20px',
            background: '#f8f9fa',
            borderRadius: '12px',
            fontSize: '14px',
            color: '#666'
          }}>
            <div style={{ marginBottom: '8px' }}>
              <strong>任務發布者：</strong> {taskData.task.kol_wallet.slice(0, 8)}...{taskData.task.kol_wallet.slice(-6)}
            </div>
            <div>
              <strong>截止時間：</strong> {new Date(taskData.task.expires_at).toLocaleString()}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PublicTaskView