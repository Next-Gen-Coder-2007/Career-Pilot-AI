import { useEffect } from 'react';
import { notify } from '@/lib/feedback';

export function useGlobalErrorCatcher() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      if (event.error) {
        notify.error(event.error, 'An unexpected error occurred.');
      }
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (event.reason) {
        notify.error(event.reason, 'An asynchronous operation failed.');
      }
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);
}
