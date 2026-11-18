import React from 'react';
import { onBeforeLogout } from '@/features/auth';
import {
  configureForegroundNotifications,
  unregisterDeviceForPush,
  usePushNotifications,
} from '@/features/notifications';

configureForegroundNotifications();
// Detach this device from the account before the session is revoked.
onBeforeLogout(unregisterDeviceForPush);

interface NotificationProviderProps {
  children: React.ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  usePushNotifications();
  return <>{children}</>;
}
