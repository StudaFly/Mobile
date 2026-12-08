import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore, userService, type ContentLocale } from '@/features/auth';
import { CHECKLIST_QUERY_KEY } from '@/features/checklist';
import { DAILY_TIP_QUERY_KEY } from '@/features/dashboard';
import { GUIDE_QUERY_KEY, TIPS_QUERY_KEY } from '@/features/guide';
import { JOURJ_QUERY_KEY } from '@/features/jourj';
import { PROGRESS_QUERY_KEY } from '@/features/mobility';
import { TIMELINE_QUERY_KEY } from '@/features/timeline';

export const CONTENT_LOCALES: readonly ContentLocale[] = ['fr', 'en-GB', 'es'];

export const CONTENT_LOCALE_LABELS: Record<ContentLocale, string> = {
  fr: 'Français',
  'en-GB': 'English',
  es: 'Español',
};

const CONTENT_QUERY_KEYS = [
  GUIDE_QUERY_KEY,
  TIPS_QUERY_KEY,
  DAILY_TIP_QUERY_KEY,
  JOURJ_QUERY_KEY,
  CHECKLIST_QUERY_KEY,
  TIMELINE_QUERY_KEY,
  PROGRESS_QUERY_KEY,
];

export function useContentLanguage() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();

  const change = useMutation({
    mutationFn: (locale: ContentLocale) => userService.patchMe({ locale }),
    onSuccess: async (updated) => {
      setUser(updated, token ?? '');
      await Promise.all(
        CONTENT_QUERY_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      );
    },
  });

  const current: ContentLocale = change.isPending && change.variables ? change.variables : (user?.locale ?? 'fr');

  return { current, change };
}
