import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import { useAuth } from './stores/auth';
import UiHost from './components/UiHost';
import { FullPageLoader } from './components/Spinner';
import Login from './pages/Login';
import Projects from './pages/Projects';
import Editor from './pages/Editor';
import { ForgotPassword, ResetPassword } from './pages/PasswordPages';
import SuperLogin from './pages/superadmin/SuperLogin';
import SuperLayout from './pages/superadmin/SuperLayout';
import SaDashboard from './pages/superadmin/Dashboard';
import SaNewspapers from './pages/superadmin/Newspapers';
import SaNewspaperDetail from './pages/superadmin/NewspaperDetail';
import SaPlans from './pages/superadmin/Plans';
import SaEmail from './pages/superadmin/Email';
import SaSettings from './pages/superadmin/Settings';
import SaActivity from './pages/superadmin/ActivityLog';

/** Newspaper area (admins). A super admin is sent to the control centre. */
function Protected({ children }) {
  const { user, checked } = useAuth();
  const loc = useLocation();
  if (!checked) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (user.role === 'superadmin') return <Navigate to="/superadmin" replace />;
  return children;
}

function SuperProtected({ children }) {
  const { user, checked } = useAuth();
  if (!checked) return <FullPageLoader />;
  if (user?.impersonatedBy) return <Navigate to="/" replace />; // just opened a newspaper
  if (!user || user.role !== 'superadmin') return <Navigate to="/superadmin/login" replace />;
  return children;
}

/** Shown while the super admin works inside a newspaper account. */
function ImpersonationBar() {
  const { user, returnToSuperadmin } = useAuth();
  const nav = useNavigate();
  if (!user?.impersonatedBy) return null;
  return (
    <div className="fixed bottom-3 left-1/2 z-[95] flex -translate-x-1/2 items-center gap-3 rounded-full bg-gradient-to-r from-slate-900 to-amber-900 py-1.5 pl-4 pr-1.5 text-[13.5px] text-white shadow-2xl ring-1 ring-amber-400/40">
      <ShieldCheck size={16} className="text-amber-300" />
      <span>Super admin view: <b>{user.newspaper_name || user.name}</b></span>
      <button className="flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 font-bold text-slate-950 hover:bg-amber-300"
        onClick={async () => { await returnToSuperadmin(); nav(`/superadmin/newspapers/${user.id}`); }}><ArrowLeft size={14} />Back to super admin</button>
    </div>
  );
}

export default function App() {
  const init = useAuth((s) => s.init);
  useEffect(() => { init(); }, [init]);
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login mode="login" />} />
        <Route path="/register" element={<Login mode="register" />} />
        <Route path="/forgot" element={<ForgotPassword />} />
        <Route path="/reset" element={<ResetPassword />} />
        <Route path="/" element={<Protected><Projects /></Protected>} />
        <Route path="/editor/:projectId" element={<Protected><Editor /></Protected>} />

        <Route path="/superadmin/login" element={<SuperLogin />} />
        <Route path="/superadmin/forgot" element={<ForgotPassword sa />} />
        <Route path="/superadmin/reset" element={<ResetPassword sa />} />
        <Route path="/superadmin" element={<SuperProtected><SuperLayout /></SuperProtected>}>
          <Route index element={<SaDashboard />} />
          <Route path="newspapers" element={<SaNewspapers />} />
          <Route path="newspapers/:id" element={<SaNewspaperDetail />} />
          <Route path="plans" element={<SaPlans />} />
          <Route path="email" element={<SaEmail />} />
          <Route path="settings" element={<SaSettings />} />
          <Route path="activity" element={<SaActivity />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ImpersonationBar />
      <UiHost />
    </>
  );
}
