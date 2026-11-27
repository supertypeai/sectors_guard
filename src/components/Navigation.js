import {
    Assessment as AssessmentIcon,
    Code as CodeIcon,
    Dashboard as DashboardIcon,
    Logout as LogoutIcon,
    Settings as SettingsIcon,
    Shield as ShieldIcon,
    Timeline as TimelineIcon,
    BarChart as VisualizationIcon,
} from '@mui/icons-material';
import {
    Box,
    Drawer,
    List,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { clearAuthToken } from '../services/api';

const DRAWER_WIDTH = 240;

const menuItems = [
  {
    text: 'Dashboard',
    icon: <DashboardIcon />,
    path: '/dashboard',
  },
  {
    text: 'Validation',
    icon: <AssessmentIcon />,
    path: '/validation-results',
  },
  {
    text: 'Guard',
    icon: <ShieldIcon />,
    path: '/guard',
  },
  {
    text: 'RPC Functions',
    icon: <CodeIcon />,
    path: '/rpc-validation',
  },
  {
    text: 'Visualization',
    icon: <VisualizationIcon />,
    path: '/visualization',
  },
  {
    text: 'Workflows',
    icon: <TimelineIcon />,
    path: '/workflows',
  },
  {
    text: 'Email Recipients',
    icon: <SettingsIcon />,
    path: '/table-configuration',
  },
];

function Navigation() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: DRAWER_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: DRAWER_WIDTH,
          boxSizing: 'border-box',
          position: 'relative',
          backgroundColor: (theme) => theme.palette.background.paper,
          border: 'none',
          borderRight: (theme) => `1px solid ${theme.palette.divider}`,
        },
      }}
    >
      <Box sx={{ overflow: 'auto' }}>
        <List>
          {menuItems.map((item) => (
            <ListItem key={item.text} disablePadding>
              <ListItemButton
                selected={location.pathname === item.path}
                onClick={() => navigate(item.path)}
                sx={{
                  mx: 1,
                  my: 0.5,
                  borderRadius: 1.5,
                  color: (theme) => theme.palette.text.secondary,
                  '&:hover': {
                    backgroundColor: (theme) => theme.palette.action.hover,
                    color: (theme) => theme.palette.text.primary,
                    '& .MuiListItemIcon-root': {
                      color: (theme) => theme.palette.primary.main,
                    },
                  },
                  '&.Mui-selected': {
                    backgroundColor: (theme) => theme.palette.action.selected,
                    color: (theme) => theme.palette.text.primary,
                    '& .MuiListItemIcon-root': {
                      color: (theme) => theme.palette.primary.main,
                    },
                    '&:hover': {
                      backgroundColor: (theme) => theme.palette.action.selected,
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ color: 'inherit' }}>{item.icon}</ListItemIcon>
                <ListItemText 
                  primary={item.text}
                  sx={{
                    '& .MuiListItemText-primary': {
                      fontWeight: 500,
                      fontSize: '0.95rem',
                    },
                  }}
                />
              </ListItemButton>
            </ListItem>
          ))}
          <ListItem disablePadding>
            <ListItemButton
              onClick={() => {
                clearAuthToken();
                navigate('/access', { replace: true });
              }}
              sx={{
                mx: 1,
                mt: 1,
                borderRadius: 1.5,
                color: (theme) => theme.palette.text.secondary,
                '&:hover': {
                  backgroundColor: (theme) => theme.palette.action.hover,
                  color: (theme) => theme.palette.text.primary,
                  '& .MuiListItemIcon-root': {
                    color: (theme) => theme.palette.error.main,
                  },
                },
              }}
            >
              <ListItemIcon sx={{ color: 'inherit' }}>
                <LogoutIcon />
              </ListItemIcon>
              <ListItemText primary="Logout" />
            </ListItemButton>
          </ListItem>
        </List>
      </Box>
    </Drawer>
  );
}

export default Navigation;
