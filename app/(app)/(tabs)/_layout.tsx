import type { ReactElement } from 'react';
import { Tabs } from 'expo-router';
import { Activity, ClipboardList, House, User, Users } from 'lucide-react-native';
import { PlayTabBar } from '@/components/navigation/PlayTabBar';
import { layout, sizes } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { useSession } from '@/hooks/useSession';
import { takePlanRootReset } from '@/lib/planTabReset';
import { corraJuntoEnabled } from '@/lib/featureFlags';

interface TabNavigation {
  isFocused: () => boolean;
  dispatch: (action: { type: 'POP_TO_TOP'; target: string | undefined }) => void;
}

function stackKeyOf(route: object): string | undefined {
  const state: unknown = Reflect.get(route, 'state');
  if (typeof state !== 'object' || state === null || !('key' in state)) return undefined;
  return typeof state.key === 'string' ? state.key : undefined;
}

function popStackToRoot(navigation: TabNavigation, stackKey: string | undefined): void {
  navigation.dispatch({ type: 'POP_TO_TOP', target: stackKey });
}

export default function TabsLayout(): ReactElement {
  const { colors } = useTheme();
  const { user } = useSession();

  return (
    <Tabs
      key={user?.id ?? 'signed-out'}
      tabBar={(props) => <PlayTabBar {...props} />}
      screenListeners={({ navigation, route }: { navigation: TabNavigation; route: { name: string } & object }) => ({
        tabPress: (): void => {
          if (navigation.isFocused()) popStackToRoot(navigation, stackKeyOf(route));
        },
        focus: (): void => {
          if (route.name === 'plan' && takePlanRootReset()) popStackToRoot(navigation, stackKeyOf(route));
          if (route.name === 'profile' || route.name === 'corra') popStackToRoot(navigation, stackKeyOf(route));
        },
      })}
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
        name="corra"
        options={{
          title: 'Corra Junto',
          ...(corraJuntoEnabled ? {} : { href: null }),
          tabBarIcon: ({ color }) => (
            <Users size={layout.tabIconSize} color={color} strokeWidth={sizes.iconStroke} />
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
