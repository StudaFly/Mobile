import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore, WebOnlyScreen } from '@/features/auth';
import { InvitationScreen, useInvitationStore } from '@/features/organization';
import { AuthStack } from './stacks/AuthStack';
import { B2CStack } from './stacks/B2CStack';
import { B2BStack } from './stacks/B2BStack';
import { linking } from './linking';
import { RootStackParamList } from './types';
import { secureStorage } from '@/core/storage/secureStorage';
import { onSessionExpired } from '@/core/api/client';
import { getApiErrorStatus, isNetworkError } from '@/core/api/errors';
import { clearLocalSession, loadSessionSnapshot, saveSessionSnapshot, userService } from '@/features/auth';
import { mobilityService, useMobilityStore } from '@/features/mobility';
import { navigationRef } from './navigationRef';

const Stack = createNativeStackNavigator<RootStackParamList>();
export { navigationRef };

export function RootNavigator() {
  const { isAuthenticated, accountType, user, setUser } = useAuthStore();
  const activeMobilityId = useMobilityStore((s) => s.activeMobilityId);
  const pendingInvitation = useInvitationStore((s) => s.pendingToken);
  const setActiveMobilityId = useMobilityStore((s) => s.setActiveMobilityId);
  const setLoaded = useMobilityStore((s) => s.setLoaded);
  const mobilityLoadedFor = useMobilityStore((s) => s.loadedForUserId);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const studentId = isAuthenticated && accountType === 'student' ? (user?.id ?? null) : null;
  const isLoadingMobility = studentId !== null && mobilityLoadedFor !== studentId;

  useEffect(() => onSessionExpired(clearLocalSession), []);

  useEffect(() => {
    async function bootstrap() {
      try {
        const token = await secureStorage.getToken();
        if (token) {
          setUser(await userService.getMe(), token);
        }
      } catch (err) {
        const status = getApiErrorStatus(err);
        if (status === 401 || status === 403) {
          clearLocalSession();
        } else if (isNetworkError(err)) {
          // No network: open with the last known profile (offline documents stay reachable).
          const token = await secureStorage.getToken();
          const snapshot = token ? loadSessionSnapshot() : null;
          if (token && snapshot) {
            setUser(snapshot.user, token);
            if (snapshot.activeMobilityId) setActiveMobilityId(snapshot.activeMobilityId);
          }
        }
      } finally {
        setIsBootstrapping(false);
      }
    }
    void bootstrap();
  }, []);

  // Name, avatar, language or Premium may have changed on another device.
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      userService
        .getMe()
        .then((me) => {
          const { token, isAuthenticated: stillIn } = useAuthStore.getState();
          if (!cancelled && stillIn && token) setUser(me, token);
        })
        .catch(() => undefined);
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [isAuthenticated, setUser]);

  // Every way in (saved session, login, OAuth, invitation) lands here, so an existing
  // mobility is picked up before the student space decides to offer creating one. Coming
  // back to the foreground checks again, for a mobility created or deleted on the web.
  useEffect(() => {
    if (studentId === null) return;
    let cancelled = false;
    const sync = () => {
      mobilityService
        .getAll()
        .then((mobilities) => {
          if (cancelled) return;
          const current = useMobilityStore.getState().activeMobilityId;
          const kept = mobilities.find((m) => m.id === current) ?? mobilities[0];
          setLoaded(studentId, kept?.id ?? null);
        })
        .catch((err) => {
          if (cancelled) return;
          const status = getApiErrorStatus(err);
          if (status === 401 || status === 403) clearLocalSession();
          else setLoaded(studentId, useMobilityStore.getState().activeMobilityId);
        });
    };
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [studentId, setLoaded]);

  useEffect(() => {
    if (isAuthenticated && user) saveSessionSnapshot(user, activeMobilityId);
  }, [isAuthenticated, user, activeMobilityId]);

  useEffect(() => {
    if (isAuthenticated && pendingInvitation && navigationRef.isReady()) {
      navigationRef.navigate('Invitation', { token: pendingInvitation });
    }
  }, [isAuthenticated, pendingInvitation]);

  if (isBootstrapping || isLoadingMobility) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} linking={linking}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthStack} />
        ) : accountType === 'platform_admin' ? (
          <Stack.Screen name="WebOnly" component={WebOnlyScreen} />
        ) : accountType === 'org_staff' ? (
          <Stack.Screen name="B2B" component={B2BStack} />
        ) : (
          <Stack.Screen name="B2C" component={B2CStack} />
        )}
        <Stack.Screen name="Invitation" component={InvitationScreen} options={{ presentation: 'modal' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
