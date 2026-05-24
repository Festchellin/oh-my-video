import { useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import { Header } from './components/Header'
import { HomePage } from './pages/HomePage'
import { VideoPlayerPage } from './pages/VideoPlayerPage'
import { UploadPage } from './pages/UploadPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ProfilePage } from './pages/ProfilePage'
import { PlaylistPage } from './pages/PlaylistPage'
import { AdminPage } from './pages/AdminPage'
import { useConfigStore, useAuthStore } from './store'

function App() {
  const loadConfig = useConfigStore((s) => s.loadConfig)
  const { token, loadUser } = useAuthStore((s) => ({ token: s.token, loadUser: s.loadUser }))

  useEffect(() => {
    loadConfig()
  }, [loadConfig])

  useEffect(() => {
    if (token) {
      loadUser()
    }
  }, [token, loadUser])

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/video/:id" element={<VideoPlayerPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/user/:id" element={<ProfilePage />} />
          <Route path="/playlist/:id" element={<PlaylistPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
