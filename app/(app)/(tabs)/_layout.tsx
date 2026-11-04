import type { ReactElement } from 'react';
import { Tabs } from 'expo-router';
import { Activity, ClipboardList, House, User } from 'lucide-react-native';
import { PlayTabBar } from '@/components/navigation/PlayTabBar';
import { layout, sizes } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { useSession } from '@/hooks/useSession';

const POP_TO_TOP_ACTION = { type: 'POP_TO_TOP' } as const;

interface TabNavigation {
  isFocused: () => boolean;
  dispatch: (action: typeof POP_TO_TOP_ACTION) => void;
}

function popToRootOnTabPress({ navigation }: { navigation: TabNavigation }): { tabPress: () => void } {
  return {
    tabPress: (): void => {
      if (navigation.isFocused()) navigation.dispatch(POP_TO_TOP_ACTION);
    },
  };
}

export default function TabsLayout(): ReactElement {
  const { colors } = useTheme();
  const { user } = useSession();

  return (
    <Tabs
      key={user?.id ?? 'signed-out'}
      tabBar={(props) => <PlayTabBar {...props} />}
      screenListeners={popToRootOnTabPress}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primaryDeep,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: {
          fontSize: sizes.tabLabel,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Início',
          tabBarIcon: ({ color }) => (
            <House size={layout.tabIconSize} color={color} strokeWidth={sizes.iconStroke} />
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: 'Plano',
          tabBarIcon: ({ color }) => (
            <ClipboardList size={layout.tabIconSize} color={color} strokeWidth={sizes.iconStroke} />
          ),
        }}
      />
      <Tabs.Screen
        name="activities"
        options={{
          title: 'Atividades',
          tabBarIcon: ({ color }) => (
            <Activity size={layout.tabIconSize} color={color} strokeWidth={sizes.iconStroke} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color }) => (
            <User size={layout.tabIconSize} color={color} strokeWidth={sizes.iconStroke} />
          ),
        }}
      />
    </Tabs>
  );
}
