import { Box } from '@mui/material';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import Sidebar from './components/Sidebar';
import ActorDialog from './guard/ActorDialog';
import CommandPalette, { PAGES } from './guard/CommandPalette';
import { useGuardStore } from './guard/store';
import useKeys from './guard/useKeys';
import Access from './pages/Access';
import Dashboard from './pages/Dashboard';
import Activity from './pages/guard/Activity';
import Checks from './pages/guard/Checks';
import Exceptions from './pages/guard/Exceptions';
import Findings from './pages/guard/Findings';
import Overview from './pages/guard/Overview';
import Runs from './pages/guard/Runs';
import RPCValidation from './pages/RPCValidation';
import TableConfiguration from './pages/TableConfiguration';
import ValidationResults from './pages/ValidationResults';
import Visualization from './pages/Visualization';
import Workflows from './pages/Workflows';
import { getAuthToken } from './services/api';
import { fd } from './theme';

const ROUTES = [
  ['/overview', Overview], ['/findings', Findings], ['/checks', Checks], ['/runs', Runs],
  ['/exceptions', Exceptions], ['/activity', Activity], ['/dashboard', Dashboard],
  ['/validation-results', ValidationResults], ['/table-configuration', TableConfiguration],
  ['/visualization', Visualization], ['/workflows', Workflows], ['/rpc-validation', RPCValidation],
];

function GlobalKeys() {
  const navigate = useNavigate();
  const { palette, setPalette, setShortcuts } = useGuardStore();
  useKeys({
    'mod+k': () => setPalette(!palette),
    '?': () => setShortcuts(true),
    ...Object.fromEntries(PAGES.map((p) => [`g ${p.key}`, () => navigate(p.path)])),
  });
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  if (pathname === '/access') return <Access />;
  if (!getAuthToken()) return <Navigate to="/access" replace />;
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: fd.bg }}>
      <Sidebar />
      <Box component="main" sx={{ flex: 1, minWidth: 0, px: { xs: 2, md: 4 }, py: 3.5 }}>
        <Box sx={{ maxWidth: 1360, mx: 'auto' }}>
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route path="/guard" element={<Navigate to="/findings" replace />} />
            {ROUTES.map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Routes>
        </Box>
      </Box>
      <GlobalKeys />
      <ActorDialog />
      <CommandPalette />
      <Toaster position="bottom-right" richColors closeButton
        toastOptions={{ style: { fontFamily: fd.font, fontSize: 13 } }} />
    </Box>
  );
}
