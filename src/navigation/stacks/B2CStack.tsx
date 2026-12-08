import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DocumentDetailScreen, DocumentsScreen, UploadDocumentScreen } from '@/features/documents';
import { GuideScreen } from '@/features/guide';
import { JourJScreen } from '@/features/jourj';
import { EditProfileScreen } from '@/features/profile';
import { MyOrganizationScreen } from '@/features/organization';
import { CreateMobilityScreen } from '@/features/mobility';
import { B2CTabNavigator } from '../tabs/B2CTabNavigator';
import { B2CStackParamList } from '../types';
import { NotificationsScreen } from '@/features/notifications';

const Stack = createNativeStackNavigator<B2CStackParamList>();

export function B2CStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={B2CTabNavigator} />
      <Stack.Screen name="Documents" component={DocumentsScreen} />
      <Stack.Screen name="DocumentDetail" component={DocumentDetailScreen} />
      <Stack.Screen
        name="UploadDocument"
        component={UploadDocumentScreen}
        options={{ presentation: 'modal', gestureEnabled: false }}
      />
      <Stack.Screen name="Guide" component={GuideScreen} />
      <Stack.Screen name="JourJ" component={JourJScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="CreateMobility" component={CreateMobilityScreen} />
      <Stack.Screen name="MyOrganization" component={MyOrganizationScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
    </Stack.Navigator>
  );
}
