import { useAuthStore } from '../store/auth.store';

export function useAiAccess(): boolean {
  return useAuthStore((state) => state.user?.premium?.active ?? false);
}
