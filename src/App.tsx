import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useSession } from './data/session'
import Layout from './app/Layout'
import Login from './pages/Login'
import MustChangePassword from './pages/MustChangePassword'
import AcceptInvite from './pages/AcceptInvite'
import PickGym from './pages/PickGym'
import Classes from './pages/classes/Classes'
import ClassForm from './pages/classes/ClassForm'
import ClassDetail from './pages/classes/ClassDetail'
import ClassConfig from './pages/classes/ClassConfig'
import Home from './pages/Home'
import Members from './pages/members/Members'
import MemberForm from './pages/members/MemberForm'
import MemberDetail from './pages/members/MemberDetail'
import Routines from './pages/routines/Routines'
import RoutineEditor from './pages/routines/RoutineEditor'
import Measures from './pages/measures/Measures'
import MyGym from './pages/gym/MyGym'
import BranchPage from './pages/gym/BranchPage'
import Profile from './pages/Profile'
import Plans from './pages/plans/Plans'
import ImportMembers from './pages/members/ImportMembers'
import Terms from './pages/Terms'
import { Loading } from './components/ui'

// HashRouter, igual que recalia-admin: estático en Vercel sin reglas de rewrite.
export default function App() {
  const { isAuthenticated, mustChangePassword, gyms, gym, can } = useSession()

  // Enlace del correo de invitación: /invitacion/<token>, sin sesión.
  const invite = window.location.pathname.match(/^\/invitacion\/([\w-]+)$/)
  if (invite) return <AcceptInvite token={invite[1]} />

  // Términos de Recallyah Board: públicos, se abren con #/terminos (con o sin sesión).
  if (window.location.hash === '#/terminos') return <Terms />

  if (!isAuthenticated) return <Login />
  if (mustChangePassword) return <MustChangePassword />
  if (gyms === null) return <div className="grid min-h-screen place-items-center"><Loading /></div>
  if (!gym) return <PickGym />

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="/miembros" element={<Members />} />
          {can('members:write') && <Route path="/miembros/nuevo" element={<MemberForm />} />}
          {can('members:write') && <Route path="/miembros/importar" element={<ImportMembers />} />}
          <Route path="/planes" element={<Plans />} />
          {can('members:write') && <Route path="/miembros/:id/editar" element={<MemberForm />} />}
          <Route path="/miembros/:id" element={<MemberDetail />} />
          {can('routines') && <Route path="/rutinas" element={<Routines />} />}
          {can('routines') && <Route path="/rutinas/:id" element={<RoutineEditor />} />}
          {can('measurements') && <Route path="/medidas" element={<Measures />} />}
          <Route path="/clases" element={<Classes />} />
          {can('members:write') && <Route path="/clases/nueva" element={<ClassForm />} />}
          {can('members:write') && <Route path="/clases/datos" element={<ClassConfig />} />}
          {can('members:write') && <Route path="/clases/:id/editar" element={<ClassForm />} />}
          <Route path="/clases/:id" element={<ClassDetail />} />
          {can('settings') && <Route path="/mi-gimnasio" element={<MyGym />} />}
          {can('settings') && <Route path="/mi-gimnasio/sedes/:id" element={<BranchPage />} />}
          <Route path="/perfil" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
