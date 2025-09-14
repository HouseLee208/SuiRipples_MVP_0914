import React, { useState, useEffect } from 'react'
import { useUser } from '../contexts/UserContext'

interface Task {
  id: string
  title: string
  description: string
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
  completion_rate: number
  status: string
  created_at: string
  expires_at: string
  task_url: string
}

const KOLTaskManager: React.FC = () => {
  const { user, isKOL } = useUser()
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreateForm, setShowCreateForm] = useState(false)
  
  // 新任務表單狀態
  const [newTask, setNewTask] = useState({
    task_title: '',
    task_description: '',
    youtube_url: '',
    check_like: false,
    check_comment: false,
    check_subscribe: false,
    reward_points: 100,
    max_participants: '',
    expires_in_hours: 168 // 7天
  })

  useEffect(() => {
    if (user && isKOL()) {
      fetchTasks()
    }
  }, [user, isKOL])

  const fetchTasks = async () => {
    try {
      setLoading(true)
      const response = await fetch('http://localhost:3001/api/kol-tasks/my-tasks', {
        credentials: 'include'
      })
      
      if (response.ok) {
        const data = await response.json()
        setTasks(data.data || [])
      } else {
        setError('無法獲取任務列表')
      }
    } catch (err) {
      setError('網路錯誤，請稍後再試')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!newTask.task_title || !newTask.youtube_url) {
      setError('請填寫必要欄位')
      return
    }

    if (!newTask.check_like && !newTask.check_comment && !newTask.check_subscribe) {
      setError('請至少選擇一項驗證條件')
      return
    }

    try {
      const response = await fetch('http://localhost:3001/api/kol-tasks/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          ...newTask,
          max_participants: newTask.max_participants ? parseInt(newTask.max_participants) : null
        })
      })

      if (response.ok) {
        const result = await response.json()
        setShowCreateForm(false)
        setNewTask({
          task_title: '',
          task_description: '',
          youtube_url: '',
          check_like: false,
          check_comment: false,
          check_subscribe: false,
          reward_points: 100,
          max_participants: '',
          expires_in_hours: 168
        })
        fetchTasks() // 重新獲取任務列表
        alert(`任務創建成功！\n任務連結：${result.data.task_url}`)
      } else {
        const errorData = await response.json()
        setError(errorData.error || '創建任務失敗')
      }
    } catch (err) {
      setError('網路錯誤，創建任務失敗')
    }
  }

  const copyTaskUrl = (taskUrl: string) => {
    navigator.clipboard.writeText(taskUrl)
    alert('任務連結已複製到剪貼板')
  }

  if (!user) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>請先登入</h2>
        <p>您需要先連接錢包並登入才能管理任務</p>
      </div>
    )
  }

  if (!isKOL()) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <h2>權限不足</h2>
        <p>只有 KOL 用戶才能管理任務</p>
      </div>
    )
  }

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ marginBottom: '30px', textAlign: 'center' }}>
        <h1>🎯 KOL 任務管理</h1>
        <p>創建和管理您的 YouTube 互動任務</p>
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
        </div>
      )}

      <div style={{ marginBottom: '30px' }}>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          style={{
            background: '#007bff',
            color: 'white',
            border: 'none',
            padding: '12px 24px',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '16px',
            fontWeight: 'bold'
          }}
        >
          {showCreateForm ? '取消創建' : '+ 創建新任務'}
        </button>
      </div>

      {showCreateForm && (
        <div style={{
          background: '#f8f9fa',
          padding: '24px',
          borderRadius: '8px',
          marginBottom: '30px',
          border: '1px solid #dee2e6'
        }}>
          <h3>創建新任務</h3>
          <form onSubmit={handleCreateTask}>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                任務標題 *
              </label>
              <input
                type="text"
                value={newTask.task_title}
                onChange={(e) => setNewTask({ ...newTask, task_title: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                placeholder="例如：觀看我的新影片並按讚"
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                任務描述
              </label>
              <textarea
                value={newTask.task_description}
                onChange={(e) => setNewTask({ ...newTask, task_description: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', minHeight: '80px' }}
                placeholder="描述任務的詳細要求..."
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                YouTube 影片連結 *
              </label>
              <input
                type="url"
                value={newTask.youtube_url}
                onChange={(e) => setNewTask({ ...newTask, youtube_url: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                驗證條件 * (至少選擇一項)
              </label>
              <div style={{ display: 'flex', gap: '20px' }}>
                <label style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={newTask.check_like}
                    onChange={(e) => setNewTask({ ...newTask, check_like: e.target.checked })}
                    style={{ marginRight: '8px' }}
                  />
                  按讚
                </label>
                <label style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={newTask.check_comment}
                    onChange={(e) => setNewTask({ ...newTask, check_comment: e.target.checked })}
                    style={{ marginRight: '8px' }}
                  />
                  留言
                </label>
                <label style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={newTask.check_subscribe}
                    onChange={(e) => setNewTask({ ...newTask, check_subscribe: e.target.checked })}
                    style={{ marginRight: '8px' }}
                  />
                  訂閱
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                  獎勵積分
                </label>
                <input
                  type="number"
                  value={newTask.reward_points}
                  onChange={(e) => setNewTask({ ...newTask, reward_points: parseInt(e.target.value) })}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                  min="1"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                  最大參與人數
                </label>
                <input
                  type="number"
                  value={newTask.max_participants}
                  onChange={(e) => setNewTask({ ...newTask, max_participants: e.target.value })}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                  placeholder="不限制"
                  min="1"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                  有效期限 (小時)
                </label>
                <input
                  type="number"
                  value={newTask.expires_in_hours}
                  onChange={(e) => setNewTask({ ...newTask, expires_in_hours: parseInt(e.target.value) })}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                  min="1"
                />
              </div>
            </div>

            <button
              type="submit"
              style={{
                background: '#28a745',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '16px',
                fontWeight: 'bold'
              }}
            >
              創建任務
            </button>
          </form>
        </div>
      )}

      <div>
        <h2>我的任務</h2>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <p>加載中...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <p>您還沒有創建任何任務</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '20px' }}>
            {tasks.map((task) => (
              <div
                key={task.id}
                style={{
                  background: '#fff',
                  border: '1px solid #dee2e6',
                  borderRadius: '8px',
                  padding: '20px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                  <h3 style={{ margin: 0, color: '#333' }}>{task.title}</h3>
                  <span
                    style={{
                      padding: '4px 12px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      background: task.status === 'active' ? '#d4edda' : '#f8d7da',
                      color: task.status === 'active' ? '#155724' : '#721c24'
                    }}
                  >
                    {task.status === 'active' ? '進行中' : '已停用'}
                  </span>
                </div>

                <p style={{ color: '#666', marginBottom: '12px' }}>{task.description}</p>
                
                <div style={{ marginBottom: '12px' }}>
                  <strong>YouTube 影片：</strong>
                  <a
                    href={task.youtube_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#007bff', textDecoration: 'none', marginLeft: '8px' }}
                  >
                    {task.video_title || task.youtube_url}
                  </a>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px', marginBottom: '16px' }}>
                  <div>
                    <strong>驗證條件：</strong>
                    <div style={{ marginTop: '4px' }}>
                      {task.verification_options.like && <span style={{ background: '#e3f2fd', padding: '2px 8px', borderRadius: '12px', fontSize: '12px', marginRight: '4px' }}>按讚</span>}
                      {task.verification_options.comment && <span style={{ background: '#e8f5e8', padding: '2px 8px', borderRadius: '12px', fontSize: '12px', marginRight: '4px' }}>留言</span>}
                      {task.verification_options.subscribe && <span style={{ background: '#fff3e0', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' }}>訂閱</span>}
                    </div>
                  </div>
                  <div>
                    <strong>獎勵積分：</strong> {task.reward_points}
                  </div>
                  <div>
                    <strong>參與統計：</strong> {task.completed_participants}/{task.total_participants}
                    {task.max_participants && ` (限制 ${task.max_participants})`}
                  </div>
                  <div>
                    <strong>完成率：</strong> {task.completion_rate}%
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <button
                    onClick={() => copyTaskUrl(task.task_url)}
                    style={{
                      background: '#17a2b8',
                      color: 'white',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '14px'
                    }}
                  >
                    複製任務連結
                  </button>
                  <small style={{ color: '#666' }}>
                    到期時間：{new Date(task.expires_at).toLocaleString()}
                  </small>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default KOLTaskManager