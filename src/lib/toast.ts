import toast from 'react-hot-toast';

/** Shared onError for mutations: shows the database's own message when it has one. */
export function showError(fallback: string) {
  return (e: unknown) => {
    const message = (e as { message?: string } | null)?.message;
    toast.error(!message || message === 'Failed to fetch' ? `${fallback}. Check your connection and try again.` : message);
  };
}
