import { Box } from '@mui/material';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import Sidebar from './components/Sidebar';
import ActorDialog from './guard/ActorDialog';
import CommandPalette, { GO } from './guard/CommandPalette';
import { REPORTED_PATH } from './guard/format';
import ReportDialog from './guard/ReportDialog';
import { useGuardStore } from './guard/store';
import { ConfirmDialog } from './guard/ui';
import useGo from './guard/useGo';
import useKeys from './guard/useKeys';
import Access from './pages/Access';
import Dashboard from './pages/Dashboard';
import Actions from './pages/guard/Actions';
import Activity from './pages/guard/Activity';
import Checks from './pages/guard/Checks';
import Claude from './pages/guard/Claude';
import Corrections from './pages/guard/Corrections';
import Exceptions from './pages/guard/Exceptions';
import Findings from './pages/guard/Findings';
import Integrations from './pages/guard/Integrations';
import Overview from './pages/guard/Overview';
import Runs from './pages/guard/Runs';
import RPCValidation from './pages/RPCValidation';
import ValidationResults from './pages/ValidationResults';
import Visualization from './pages/Visualization';
import Workflows from './pages/Workflows';
import { getAuthToken } from './services/api';
import { fd } from './theme';

const ROUTES = [
  ['/overview', Overview], ['/findings', Findings], ['/checks', Checks], ['/runs', Runs], ['/actions', Actions],
  ['/exceptions', Exceptions], ['/activity', Activity], ['/corrections', Corrections], ['/claude', Claude], ['/dashboard', Dashboard],
  ['/integrations', Integrations], ['/validation-results', ValidationResults],
  ['/visualization', Visualization], ['/workflows', Workflows], ['/rpc-validation', RPCValidation],
];

function GlobalKeys() {
  const go = useGo();
  const { palette, setPalette, setShortcuts, setReporting } = useGuardStore();
  useKeys({
    'mod+k': () => setPalette(!palette),
    '?': () => setShortcuts(true),
    i: () => setReporting({ target: 'general' }),
    ...Object.fromEntries(GO.map((p) => [`g ${p.key}`, () => go(p.path)])),
  });
  return null;
}

function InboxRedirect() {
  const { search } = useLocation();
  return <Navigate to={`${REPORTED_PATH}${search.replace('?', '&')}`} replace />;
}

function LeaveDialog() {
  const navigate = useNavigate();
  const { pendingNav, requestNav, setLeaveGuard } = useGuardStore();
  return (
    <ConfirmDialog open={!!pendingNav} title="Discard unsaved changes?" danger confirm="Discard"
      body="Your edits on this page have not been saved."
      onClose={() => requestNav(null)}
      onConfirm={() => { setLeaveGuard(null); navigate(pendingNav); requestNav(null); }} />
  );
}

export default function App() {
  const { pathname } = useLocation();
  if (pathname === '/access') return <Access />;
  if (!getAuthToken()) return <Navigate to="/access" replace />;
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: fd.bg }}>
      <Sidebar />
      <Box component="main" sx={{ flex: 1, minWidth: 0, px: { xs: 2, md: 4 }, pt: { xs: 9.5, md: 3.5 }, pb: 3.5 }}>
        <Box sx={{ maxWidth: 1360, mx: 'auto' }}>
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route path="/guard" element={<Navigate to="/findings" replace />} />
            <Route path="/inbox" element={<InboxRedirect />} />
            <Route path="/table-configuration" element={<Navigate to="/integrations" replace />} />
            {ROUTES.map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Routes>
        </Box>
      </Box>
      <GlobalKeys />
      <ActorDialog />
      <ReportDialog />
      <LeaveDialog />
      <CommandPalette />
      <Toaster position="bottom-right" richColors closeButton
        toastOptions={{ style: { fontFamily: fd.font, fontSize: 13 } }} />
    </Box>
  );
}
