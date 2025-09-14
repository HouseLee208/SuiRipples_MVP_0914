import '@mysten/dapp-kit/dist/index.css'
import './App.css'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { UserProvider } from './contexts/UserContext'
import HomePage from './pages/HomePage'
import AdminDashboard from './pages/AdminDashboard'
import KOLCollectionManager from './pages/KOLCollectionManager'
import NFTMarketplace from './pages/NFTMarketplace'
import MyNFTs from './pages/MyNFTs'
import KOLTaskManager from './pages/KOLTaskManager'
import TaskWall from './pages/TaskWall'
import TaskDetails from './pages/TaskDetails'
import PublicTaskView from './pages/PublicTaskView'

function App() {
  return (
    <UserProvider>
      <Router>
        <div className="App">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/kol/collections" element={<KOLCollectionManager />} />
            <Route path="/kol/tasks" element={<KOLTaskManager />} />
            <Route path="/kol/tasks/:taskId" element={<TaskDetails />} />
            <Route path="/tasks" element={<TaskWall />} />
            <Route path="/task/:taskId" element={<PublicTaskView />} />
            <Route path="/marketplace" element={<NFTMarketplace />} />
            <Route path="/my-nfts" element={<MyNFTs />} />
          </Routes>
        </div>
      </Router>
    </UserProvider>
  )
}

export default App
