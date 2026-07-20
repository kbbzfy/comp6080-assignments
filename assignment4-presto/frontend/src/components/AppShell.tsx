import type { ReactNode } from 'react';
import { Box, Button, Container, Stack } from '@mui/material';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/auth';
import { ErrorSnackbar } from './ErrorSnackbar';

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();
  const isPreviewRoute = location.pathname.startsWith('/preview/');

  const showAuthActions = location.pathname === '/' || location.pathname === '/login' || location.pathname === '/register';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (isPreviewRoute) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
        {children}
        <ErrorSnackbar />
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Container maxWidth="lg">
          <Stack direction="row" alignItems="center" justifyContent="space-between" py={1.5}>
            <Button component={RouterLink} to="/" color="inherit" sx={{ fontWeight: 700 }}>
              Presto
            </Button>

            {showAuthActions ? (
              <Stack direction="row" spacing={1}>
                <Button component={RouterLink} to="/login" variant="outlined">
                  Login
                </Button>
                <Button component={RouterLink} to="/register" variant="contained">
                  Register
                </Button>
              </Stack>
            ) : isAuthenticated ? (
              <Button onClick={handleLogout} variant="outlined">
                Logout
              </Button>
            ) : null
            }
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 4 } }}>
        {children}
      </Container>

      <ErrorSnackbar />
    </Box>
  );
}

