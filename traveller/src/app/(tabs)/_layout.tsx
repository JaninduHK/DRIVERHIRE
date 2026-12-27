import { View, Text, Pressable } from 'react-native';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, FileText, MessageSquare, User, type LucideIcon } from 'lucide-react-native';
import { useBriefs, useConversations } from '../../hooks/queries';
import { colors } from '../../theme/colors';

const ITEMS: { name: string; label: string; Icon: LucideIcon }[] = [
  { name: 'index', label: 'Home', Icon: Home },
  { name: 'quotes', label: 'Quotes', Icon: FileText },
  { name: 'chats', label: 'Chats', Icon: MessageSquare },
  { name: 'profile', label: 'Profile', Icon: User },
];

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <View className="absolute -top-1 left-3 h-[19px] min-w-[19px] items-center justify-center rounded-full bg-danger px-[5px]">
      <Text className="font-xheavy text-[11px] text-white">{n > 99 ? '99+' : n}</Text>
    </View>
  );
}

function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { data: conversations } = useConversations();
  const { data: briefs } = useBriefs();
  const unread = (conversations ?? []).reduce((n, c) => n + (c.unreadCount ?? 0), 0);
  // Open requests that have offers waiting to be compared.
  const offers = (briefs ?? []).filter((b) => b.status === 'open' && (b.offersCount ?? 0) > 0).length;
  const active = state.routes[state.index]?.name;

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 10) + 6 }}
      className="flex-row border-t border-[#e3e9e7] bg-white px-2 pt-[7px]"
    >
      {ITEMS.map(({ name, label, Icon }) => {
        const focused = active === name;
        const color = focused ? colors.deep : colors.muted;
        return (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            className="h-[52px] flex-1 items-center justify-center gap-[3px] rounded-xl"
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: name, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(name);
            }}
          >
            <View>
              <Icon size={22} color={color} strokeWidth={focused ? 2.2 : 1.9} />
              {name === 'chats' ? <Count n={unread} /> : null}
              {name === 'quotes' ? <Count n={offers} /> : null}
            </View>
            <Text style={{ color }} className={`text-[11.5px] ${focused ? 'font-xheavy' : 'font-heavy'}`}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="quotes" />
      <Tabs.Screen name="chats" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
