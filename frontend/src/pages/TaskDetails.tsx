import React, { useState, useEffect } from 'react'
import { useUser } from '../contexts/UserContext'
import { useParams } from 'react-router-dom'

interface TaskDetails {
  task: {
    id: string
    title: string
    description: string
    youtube_url: string
    video_title: string
    channel_title: string
    collection_id?: string
    verification_options: {
      like: boolean
      comment: boolean
      subscribe: boolean
    }
    reward_points: number
    max_participants?: number
    status: string
    created_at: string
    expires_at: string
    task_url: string
  }
  stats: {
    total_participants: number
    completed_participants: number
    completion_rate: number
    likes_count: number
    comments_count: number
    subscribes_count: number
    total_points_awarded: number
  }
}

interface Participant {
  user_wallet: string
  user_name: string
  youtube_username?: string
  verification_results: {
    like: boolean
    comment: boolean
    subscribe: boolean
  }
  points_earned: number
  status: string
  verification_time: string
}

const TaskDetails: React.FC = () => {
  const { taskId } = useParams<{ taskId: string }>()
  const { user, isKOL } = useUser()
  const [taskDetails, setTaskDetails] = useState<TaskDetails | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [loading, setLoading] = useState(true)
  const [participantsLoading, setParticipantsLoading] = useState(false)
  const [error, setError] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  useEffect(() => {
    if (user && isKOL() && taskId) {
      fetchTaskDetails()
      fetchParticipants()
    }
  }, [user, isKOL, taskId, currentPage])

  const fetchTaskDetails = async () => {
    try {
      setLoading(true)
      const response = await fetch(`http://localhost:3001/api/kol-tasks/${taskId}`, {
        credentials: 'include'
      })
      
      if (response.ok) {
        const data = await response.json()
        setTaskDetails(data.data)
      } else {
        setError('無法獲取任務詳情')
      }
    } catch (err) {
      setError('網路錯誤，請稍後再試')
    } finally {
      setLoading(false)
    }
  }

  const fetchParticipants = async () => {
    try {
      setParticipantsLoading(true)
      const response = await fetch(`http://localhost:3001/api/kol-tasks/${taskId}/participants?page=${currentPage}`, {
        credentials: 'include'
      })
      
      if (response.ok) {
        const data = await response.json()
        setParticipants(data.data || [])
        setTotalPages(data.pagination.totalPages || 1)
      } else {
        setError('無法獲取參與者列表')
      }
    } catch (err) {
      setError('網路錯誤，請稍後再試')
    } finally {
      setParticipantsLoading(false)
    }
  }

  const updateTaskStatus = async (newStatus: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/kol-tasks/${taskId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ status: newStatus })
      })

      if (response.ok) {
        fetchTaskDetails()
        alert(`任務狀態已更新為：${newStatus === 'active' ? '啟用' : newStatus === 'disabled' ? '停用' : '過期'}`)
      } else {
        const errorData = await response.json()
        setError(errorData.error || '更新狀態失敗')
      }
    } catch (err) {
      setError('網路錯誤，請稍後再試')
    }
  }

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>請先登入</h2>
        <p>您需要先連接錢包並登入才能查看任務詳情</p>
      </div>
    )
  }

  if (!isKOL()) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>權限不足</h2>
        <p>只有 KOL 用戶才能查看任務詳情</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <p>載入任務詳情中...</p>
      </div>
    )
  }

  if (!taskDetails) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>找不到任務</h2>
        <p>該任務不存在或您無權查看</p>
      </div>
    )
  }

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ marginBottom: '30px' }}>
        <h1>📊 任務詳情與統計</h1>
        <p>管理您的任務和查看參與者統計</p>
      </header>

      {error && (
        <div style={{ 
          background: '#fee', 
          color: '#c33', 
          padding: '10px', 
          borderRadius: '5px', 
          marginBottom: '20px',
          border: '1px solid #fcc'
        }}>
          {error}
          <button
            onClick={() => setError('')}
            style={{ float: 'right', background: 'none', border: 'none', color: '#c33', cursor: 'pointer' }}
          >
            ×
          </button>
        </div>
      )}

      {/* 任務基本資訊 */}
      <div style={{
        background: '#fff',
        border: '1px solid #dee2e6',
        borderRadius: '8px',
        padding: '24px',
        marginBottom: '24px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
          <h2 style={{ margin: 0, color: '#333' }}>{taskDetails.task.title}</h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <span
              style={{
                padding: '6px 12px',
                borderRadius: '16px',
                fontSize: '12px',
                fontWeight: 'bold',
                background: taskDetails.task.status === 'active' ? '#d4edda' : '#f8d7da',
                color: taskDetails.task.status === 'active' ? '#155724' : '#721c24'
              }}
            >
              {taskDetails.task.status === 'active' ? '進行中' : '已停用'}
            </span>
            {taskDetails.task.status === 'active' ? (
              <button
                onClick={() => updateTaskStatus('disabled')}
                style={{
                  background: '#dc3545',
                  color: 'white',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px'
                }}
              >
                停用任務
              </button>
            ) : (
              <button
                onClick={() => updateTaskStatus('active')}
                style={{
                  background: '#28a745',
                  color: 'white',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px'
                }}
              >
                啟用任務
              </button>
            )}
          </div>
        </div>

        <p style={{ color: '#666', marginBottom: '16px' }}>{taskDetails.task.description}</p>

        <div style={{ marginBottom: '16px' }}>
          <strong>YouTube 影片：</strong>
          <a
            href={taskDetails.task.youtube_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#007bff', textDecoration: 'none', marginLeft: '8px' }}
          >
            {taskDetails.task.video_title || taskDetails.task.youtube_url}
          </a>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          <div>
            <strong>驗證條件：</strong>
            <div style={{ marginTop: '4px' }}>
              {taskDetails.task.verification_options.like && <span style={{ background: '#e3f2fd', padding: '2px 8px', borderRadius: '12px', fontSize: '12px', marginRight: '4px' }}>按讚</span>}
              {taskDetails.task.verification_options.comment && <span style={{ background: '#e8f5e8', padding: '2px 8px', borderRadius: '12px', fontSize: '12px', marginRight: '4px' }}>留言</span>}
              {taskDetails.task.verification_options.subscribe && <span style={{ background: '#fff3e0', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' }}>訂閱</span>}
            </div>
          </div>
          <div>
            <strong>獎勵積分：</strong> {taskDetails.task.reward_points}
          </div>
          <div>
            <strong>創建時間：</strong> {new Date(taskDetails.task.created_at).toLocaleString()}
          </div>
          <div>
            <strong>過期時間：</strong> {new Date(taskDetails.task.expires_at).toLocaleString()}
          </div>
        </div>
      </div>

      {/* 統計資訊 */}
      <div style={{
        background: '#fff',
        border: '1px solid #dee2e6',
        borderRadius: '8px',
        padding: '24px',
        marginBottom: '24px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '20px' }}>📈 參與統計</h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
          <div style={{ textAlign: 'center', padding: '16px', background: '#f8f9fa', borderRadius: '8px' }}>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#007bff' }}>
              {taskDetails.stats.total_participants}
            </div>
            <div style={{ color: '#666', fontSize: '14px' }}>總參與人數</div>
          </div>
          
          <div style={{ textAlign: 'center', padding: '16px', background: '#f8f9fa', borderRadius: '8px' }}>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#28a745' }}>
              {taskDetails.stats.completed_participants}
            </div>
            <div style={{ color: '#666', fontSize: '14px' }}>完成人數</div>
          </div>
          
          <div style={{ textAlign: 'center', padding: '16px', background: '#f8f9fa', borderRadius: '8px' }}>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#17a2b8' }}>
              {taskDetails.stats.completion_rate}%
            </div>
            <div style={{ color: '#666', fontSize: '14px' }}>完成率</div>
          </div>
          
          <div style={{ textAlign: 'center', padding: '16px', background: '#f8f9fa', borderRadius: '8px' }}>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#ffc107' }}>
              {taskDetails.stats.total_points_awarded}
            </div>
            <div style={{ color: '#666', fontSize: '14px' }}>總發放積分</div>
          </div>
        </div>

        <div style={{ marginTop: '20px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          <div style={{ textAlign: 'center', padding: '12px', background: '#e3f2fd', borderRadius: '6px' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#1976d2' }}>
              {taskDetails.stats.likes_count}
            </div>
            <div style={{ color: '#666', fontSize: '12px' }}>按讚次數</div>
          </div>
          
          <div style={{ textAlign: 'center', padding: '12px', background: '#e8f5e8', borderRadius: '6px' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#2e7d32' }}>
              {taskDetails.stats.comments_count}
            </div>
            <div style={{ color: '#666', fontSize: '12px' }}>留言次數</div>
          </div>
          
          <div style={{ textAlign: 'center', padding: '12px', background: '#fff3e0', borderRadius: '6px' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#f57c00' }}>
              {taskDetails.stats.subscribes_count}
            </div>
            <div style={{ color: '#666', fontSize: '12px' }}>訂閱次數</div>
          </div>
        </div>
      </div>

      {/* 參與者列表 */}
      <div style={{
        background: '#fff',
        border: '1px solid #dee2e6',
        borderRadius: '8px',
        padding: '24px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '20px' }}>👥 參與者列表</h3>
        
        {participantsLoading ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <p>載入參與者資料中...</p>
          </div>
        ) : participants.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <p>暫無參與者</p>
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #dee2e6' }}>
                    <th style={{ padding: '12px', textAlign: 'left' }}>用戶</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>YouTube 頻道</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>按讚</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>留言</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>訂閱</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>獲得積分</th>
                    <th style={{ padding: '12px', textAlign: 'center' }}>狀態</th>
                    <th style={{ padding: '12px', textAlign: 'left' }}>完成時間</th>
                  </tr>
                </thead>
                <tbody>
                  {participants.map((participant, index) => (
                    <tr key={index} style={{ borderBottom: '1px solid #dee2e6' }}>
                      <td style={{ padding: '12px' }}>
                        <div>
                          <strong>{participant.user_name}</strong>
                          <div style={{ fontSize: '12px', color: '#666' }}>
                            {participant.user_wallet}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '12px' }}>
                        {participant.youtube_username || '-'}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        {participant.verification_results.like ? '✅' : '❌'}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        {participant.verification_results.comment ? '✅' : '❌'}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        {participant.verification_results.subscribe ? '✅' : '❌'}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <strong style={{ color: '#007bff' }}>
                          {participant.points_earned}
                        </strong>
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <span
                          style={{
                            padding: '4px 8px',
                            borderRadius: '12px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            background: participant.status === 'completed' ? '#d4edda' : 
                                       participant.status === 'pending' ? '#fff3cd' : '#f8d7da',
                            color: participant.status === 'completed' ? '#155724' : 
                                   participant.status === 'pending' ? '#856404' : '#721c24'
                          }}
                        >
                          {participant.status === 'completed' ? '完成' : 
                           participant.status === 'pending' ? '進行中' : '失敗'}
                        </span>
                      </td>
                      <td style={{ padding: '12px', fontSize: '14px', color: '#666' }}>
                        {participant.verification_time ? 
                          new Date(participant.verification_time).toLocaleString() : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 分頁 */}
            {totalPages > 1 && (
              <div style={{ 
                marginTop: '20px', 
                display: 'flex', 
                justifyContent: 'center',
                gap: '8px'
              }}>
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  style={{
                    padding: '8px 16px',
                    border: '1px solid #dee2e6',
                    borderRadius: '4px',
                    background: currentPage === 1 ? '#f8f9fa' : '#fff',
                    cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
                  }}
                >
                  上一頁
                </button>
                
                <span style={{ 
                  padding: '8px 16px',
                  display: 'flex',
                  alignItems: 'center'
                }}>
                  第 {currentPage} 頁，共 {totalPages} 頁
                </span>
                
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  style={{
                    padding: '8px 16px',
                    border: '1px solid #dee2e6',
                    borderRadius: '4px',
                    background: currentPage === totalPages ? '#f8f9fa' : '#fff',
                    cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
                  }}
                >
                  下一頁
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default TaskDetails