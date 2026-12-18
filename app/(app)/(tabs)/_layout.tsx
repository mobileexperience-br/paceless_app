import type { ReactElement } from 'react';
import { Tabs } from 'expo-router';
import { Activity, ClipboardList, House, User, Users } from 'lucide-react-native';
import { PlayTabBar } from '@/components/navigation/PlayTabBar';
import { layout, sizes } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { useSession } from '@/hooks/useSession';
import { takePlanRootReset } from '@/lib/planTabReset';
import { takeProfileRootReset } from '@/lib/profileTabReset';
import { corraJuntoEnabled } from '@/lib/featureFlags';
import { canPopStack, stackKeyOf } from '@/lib/tabStack';

interface TabRoute {
  key: string;
  name: string;
  state?: object;
}

interface TabState {
  index: number;
  routes: TabRoute[];
}

interface TabNavigation {
  isFocused: () => boolean;
  getState: () => TabState;
  dispatch: (action: StackAction) => void;
}

type StackAction =
  | { type: 'POP_TO_TOP'; target: string | undefined }
  | { type: 'RESET'; payload: TabState };

function popStackToRoot(navigation: TabNavigation, route: object): void {
  if (!canPopStack(route)) return;
  navigation.dispatch({ type: 'POP_TO_TOP', target: stackKeyOf(route) });
}

function resetProfileToRoot(navigation: TabNavigation): void {
  const tabState = navigation.getState();
  const routes = tabState.routes.map((tab) =>
    tab.name === 'profile' ? { key: tab.key, name: tab.name, state: { index: 0, routes: [{ name: 'index' }] } } : tab,
  );
  navigation.dispatch({ type: 'RESET', payload: { ...tabState, routes } });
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
          if (route.name === 'profile') resetProfileToRoot(navigation);
          else if (navigation.isFocused()) popStackToRoot(navigation, route);
        },
        focus: (): void => {
          if (route.name === 'plan' && takePlanRootReset()) popStackToRoot(navigation, route);
          if (route.name === 'profile' && takeProfileRootReset()) resetProfileToRoot(navigation);
          if (route.name === 'corra') popStackToRoot(navigation, route);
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
        name="(home)"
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
