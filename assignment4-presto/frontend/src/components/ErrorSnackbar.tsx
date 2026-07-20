import { Alert, Snackbar } from '@mui/material';
import { useToast } from '../contexts/toast';

export function ErrorSnackbar() {
  const { state, clear } = useToast();

  return (
    <Snackbar
      open={state.open}
      autoHideDuration={6000}
      onClose={clear}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
    >
      <Alert onClose={clear} severity="error" variant="filled" sx={{ width: '100%' }}>
        {state.message || 'Something went wrong.'}
      </Alert>
    </Snackbar>
  );
}

