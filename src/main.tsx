import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import App from './App';
import ErrorBoundary from '@/components/ui/ErrorBoundary';
import { AuthProvider } from '@/contexts/AuthContext';
import { isConfigured } from '@/lib/supabase';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      {isConfigured ? (
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthProvider>
              <App />
            </AuthProvider>
          </BrowserRouter>
          <Toaster position="top-center" toastOptions={{ duration: 3500, className: '!bg-ink-900 !text-white !text-sm dark:!bg-ink-100 dark:!text-ink-900' }} />
        </QueryClientProvider>
      ) : (
        <div className="flex min-h-dvh items-center justify-center p-6 text-center">
          <div className="max-w-md">
            <h1 className="text-2xl font-bold">MessConnect isn't connected yet</h1>
            <p className="muted mt-2 text-sm">
              Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then build the site again.
            </p>
          </div>
        </div>
      )}
    </ErrorBoundary>
  </React.StrictMode>
);
