import { MessageCircle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Header, Body, Card, SearchField, Loading, ErrorState, Empty } from '../../components/ui';
import { SignInPanel } from '../../components/SignInPanel';
import { Avatar } from '../../components/Avatar';
import { useAuth } from '../../auth/AuthContext';
import { useConversations } from '../../hooks/queries';
import { relativeTime } from '../../lib/format';
import type { Conversation } from '../../types';

const contextLine = (c: Conversation) => {
  const o = c.latestOffer;
  if (o?.totalPrice != null) {
    if (o.status === 'accepted') return `Booked, $${Math.round(o.totalPrice)}`;
    if (o.status === 'pending') return `Offer $${Math.round(o.totalPrice)}`;
  }
  return c.vehicle?.model ?? null;
};

const lastText = (c: Conversation) => {
  const m = c.lastMessage;
  if (!m) return 'No messages yet';
  if (m.type === 'offer') return m.mine ? 'You sent an offer' : 'Sent you an offer';
  if (m.type === 'brief') return 'Quote request';
  const body = (m.body || '').replace(/\s+/g, ' ').trim();
  return m.mine ? `You: ${body}` : body;
};

export default function Chats() {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { data, isLoading, isError, refetch, isRefetching } = useConversations();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data ?? []).filter((c) => (term ? (c.participants?.driver?.name ?? '').toLowerCase().includes(term) : true));
  }, [data, q]);
  const unread = (data ?? []).reduce((n, c) => n + (c.unreadCount ? 1 : 0), 0);

  return (
    <View className="flex-1 bg-canvas">
      <Header
        title="Chats"
        titleSize={25}
        subtitle={isSignedIn ? (unread ? `${unread} unread` : 'All caught up') : 'Talk to drivers before you book'}
      />
      {!isSignedIn ? (
        <Body>
          <SignInPanel Icon={MessageCircle} title="Chat with drivers" text="Ask questions, agree the route and get offers right in the chat." reason="Sign in to chat with drivers" />
        </Body>
      ) : (
        <Body onRefresh={refetch} refreshing={isRefetching}>
          {isLoading ? (
            <Loading />
          ) : isError ? (
            <ErrorState onRetry={refetch} />
          ) : (data ?? []).length === 0 ? (
            <Card>
              <Empty title="No chats yet" text="When a driver replies or sends an offer, the chat shows up here." action="Explore all drivers" onAction={() => router.push('/drivers')} />
            </Card>
          ) : (
            <>
              <SearchField value={q} onChangeText={setQ} placeholder="Search chats" />
              <Card pad={false} className="overflow-hidden">
                {list.map((c, i) => {
                  const driver = c.participants?.driver;
                  const ctx = contextLine(c);
                  const isUnread = (c.unreadCount ?? 0) > 0;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => router.push(`/chat/${c.id}`)}
                      className={`flex-row items-start gap-3 bg-white p-3.5 active:bg-[#f5f9f7] ${i > 0 ? 'border-t border-hairline' : ''}`}
                    >
                      <Avatar name={driver?.name} uri={driver?.profilePhoto} size={46} rounded={14} />
                      <View className="min-w-0 flex-1">
                        <View className="flex-row items-center gap-2">
                          <Text className="flex-1 font-xheavy text-[14.5px] text-ink" numberOfLines={1}>
                            {driver?.name ?? 'Driver'}
                          </Text>
                          <Text className="font-med text-[12.5px] text-muted">{relativeTime(c.lastMessageAt || c.updatedAt)}</Text>
                        </View>
                        {ctx ? <Text className="my-px font-heavy text-[12px] text-brand-deep">{ctx}</Text> : null}
                        <View className="flex-row items-center gap-2">
                          <Text className={`flex-1 text-[12.5px] ${isUnread ? 'font-xheavy text-ink' : 'font-med text-muted'}`} numberOfLines={1}>
                            {lastText(c)}
                          </Text>
                          {isUnread ? (
                            <View className="h-[19px] min-w-[19px] items-center justify-center rounded-full bg-danger px-[5px]">
                              <Text className="font-xheavy text-[11px] text-white">{c.unreadCount}</Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
                {list.length === 0 ? <Text className="p-[18px] text-center font-med text-[13px] text-muted">No chats match that search.</Text> : null}
              </Card>
            </>
          )}
        </Body>
      )}
    </View>
  );
}
