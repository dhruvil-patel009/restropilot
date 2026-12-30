import React from 'react';
import { Tabs, Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMobileAuth } from '../../src/context/AuthContext';
import { useOrbitTheme } from '../../src/theme/orbitTheme';
import { useMobileLocale } from '../../src/i18n/translations';

export default function TabsLayout() {
  const { session, isLoading, allowedWorkspaces } = useMobileAuth();
  const { palette } = useOrbitTheme();
  const { t } = useMobileLocale();

  if (!isLoading && !session) {
    return <Redirect href="/(auth)/login" />;
  }

  const canWaiter = allowedWorkspaces.includes('waiter');
  const canKitchen = allowedWorkspaces.includes('kitchen');
  const canPos = allowedWorkspaces.includes('pos');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textSecondary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="waiter"
        options={{
          title: 'Service',
          href: canWaiter ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="restaurant" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="kitchen"
        options={{
          title: 'Kitchen',
          href: canKitchen ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="flame" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="billing"
        options={{
          title: 'Billing',
          href: canPos ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="card" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('settings'),
          tabBarIcon: ({ color, size }) => <Ionicons name="apps" size={size} color={String(color)} />,
        }}
      />
    </Tabs>
  );
}
