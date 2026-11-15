import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useSession } from './data/session'
import Layout from './app/Layout'
import Login from './pages/Login'
import MustChangePassword from './pages/MustChangePassword'
import AcceptInvite from './pages/AcceptInvite'
import Clients from './pages/Clients'
import ClientDetail from './pages/ClientDetail'
import Routines from './pages/routines/Routines'
import RoutineEditor from './pages/routines/RoutineEditor'
import Terms from './pages/Terms'
import { Loading } from './components/ui'

/* Desactivados:
import Profile from './pages/Profile'
import PickGym from './pages/PickGym'
import MyGym from './pages/gym/MyGym'
import BranchPage from './pages/gym/BranchPage'
*/

export default function App() {
  const { isAuthenticated, mustChangePassword, gyms, gym } = useSession()

  const invite = window.location.pathname.match(/^\/invitacion\/([\w-]+)$/)
  if (invite) return <AcceptInvite token={invite[1]} />

  if (window.location.hash === '#/terminos') return <Terms />

  if (!isAuthenticated) return <Login />
  if (mustChangePassword) return <MustChangePassword />
  if (gyms === null) return <div className="grid min-h-screen place-items-center"><Loading /></div>
  if (!gym) return <div className="grid min-h-screen place-items-center"><Loading /></div>

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/rutinas" replace />} />
          <Route path="/clientes" element={<Clients />} />
          <Route path="/clientes/:id" element={<ClientDetail />} />
          <Route path="/rutinas" element={<Routines />} />
          <Route path="/rutinas/:id" element={<RoutineEditor />} />
          <Route path="*" element={<Navigate to="/rutinas" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
