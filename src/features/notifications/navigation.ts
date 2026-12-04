import { navigationRef } from '@/navigation/navigationRef';
import type { AccountType } from '@/features/auth';
import { isDocumentReminder, isTaskReminder } from './utils/format';

/** Opens the screen a notification is about: the checklist for task reminders, the document
 * for an expiry reminder, the list otherwise. */
export function openNotificationTarget(
  type: string | undefined,
  accountType: AccountType | undefined,
  data: Record<string, unknown> = {},
): void {
  if (!navigationRef.isReady()) return;
  if (accountType === 'org_staff') {
    navigationRef.navigate('B2B', { screen: 'Notifications' });
  } else if (type && isTaskReminder(type)) {
    navigationRef.navigate('B2C', { screen: 'Tabs', params: { screen: 'Checklist' } });
  } else if (type && isDocumentReminder(type) && typeof data.documentId === 'string') {
    navigationRef.navigate('B2C', { screen: 'DocumentDetail', params: { documentId: data.documentId } });
  } else {
    navigationRef.navigate('B2C', { screen: 'Notifications' });
  }
}

/** A tap on a row of the notifications list opens its target when there is one. */
export function hasNotificationTarget(type: string): boolean {
  return isTaskReminder(type) || isDocumentReminder(type);
}
