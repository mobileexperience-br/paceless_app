import type { ReactElement } from 'react';
import { Tabs } from 'expo-router';
import { Activity, ClipboardList, House, User } from 'lucide-react-native';
import { PlayTabBar } from '@/components/navigation/PlayTabBar';
import { layout, sizes } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { useSession } from '@/hooks/useSession';
import { takePlanRootReset } from '@/lib/planTabReset';
import { takeProfileRootReset } from '@/lib/profileTabReset';

interface TabNavigation {
  isFocused: () => boolean;
  dispatch: (action: StackAction) => void;
}

type StackAction =
  | { type: 'POP_TO_TOP'; target: string | undefined }
  | { type: 'RESET'; target: string; payload: { index: number; routes: { name: string }[] } };

function stackKeyOf(route: object): string | undefined {
  const state: unknown = Reflect.get(route, 'state');
  if (typeof state !== 'object' || state === null || !('key' in state)) return undefined;
  return typeof state.key === 'string' ? state.key : undefined;
}

function popStackToRoot(navigation: TabNavigation, stackKey: string | undefined): void {
  navigation.dispatch({ type: 'POP_TO_TOP', target: stackKey });
}

function resetStackToRoot(navigation: TabNavigation, stackKey: string | undefined): void {
  if (stackKey === undefined) return;
  navigation.dispatch({ type: 'RESET', target: stackKey, payload: { index: 0, routes: [{ name: 'index' }] } });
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
          if (route.name === 'profile') resetStackToRoot(navigation, stackKeyOf(route));
          else if (navigation.isFocused()) popStackToRoot(navigation, stackKeyOf(route));
        },
        focus: (): void => {
          if (route.name === 'plan' && takePlanRootReset()) popStackToRoot(navigation, stackKeyOf(route));
          if (route.name === 'profile' && takeProfileRootReset()) resetStackToRoot(navigation, stackKeyOf(route));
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
