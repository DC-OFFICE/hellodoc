import { useEffect, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { checkBackendAvailable } from '@/lib/api';

const RETRY_INTERVAL_MS = 2500;
const REQUEST_TIMEOUT_MS = 2500;

export function BackendStartupGate({ children }: { children: ReactNode }) {
  const [isBackendReady, setIsBackendReady] = useState(false);

  useEffect(() => {
    if (isBackendReady) return;

    let cancelled = false;
    let retryTimeoutId: number | undefined;
    let activeController: AbortController | null = null;

    async function checkAvailability() {
      const controller = new AbortController();
      activeController = controller;
      const requestTimeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      const available = await checkBackendAvailable(controller.signal);
      window.clearTimeout(requestTimeoutId);

      if (cancelled) return;

      if (available) {
        setIsBackendReady(true);
        return;
      }

      retryTimeoutId = window.setTimeout(() => {
        void checkAvailability();
      }, RETRY_INTERVAL_MS);
    }

    void checkAvailability();

    return () => {
      cancelled = true;
      activeController?.abort();
      if (retryTimeoutId !== undefined) {
        window.clearTimeout(retryTimeoutId);
      }
    };
  }, [isBackendReady]);

  if (!isBackendReady) {
    return (
      <div
        className="flex min-h-screen w-full flex-col items-center justify-center gap-3 bg-background text-foreground"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
        <p className="text-sm font-medium text-muted-foreground">Please wait...</p>
      </div>
    );
  }

  return <>{children}</>;
}

