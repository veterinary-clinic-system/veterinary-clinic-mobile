// Mirrors veterinary-clinic-web/src/components/messaging/MessagingProvider.tsx. Differences:
// the socket reconnects when the app returns to the foreground (Android may drop it in
// the background), and the call layer is the native CallProvider.
import { InfiniteData, useQueryClient } from '@tanstack/react-query';
import { ReactNode, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Socket } from 'socket.io-client';

import { ChatMessage, Conversation, messagingKeys } from '@/api/messaging.api';
import { connectMessagingSocket, disconnectMessagingSocket } from '@/api/messaging-socket';
import { useAuth } from '@/auth/AuthProvider';
import { CallProvider } from '@/calls/CallProvider';
import { appendMessageToCache, updateConversationPreviewInCache } from './shared';

function RealtimeBridge({ socket }: { socket: Socket }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const onMessage = (message: ChatMessage) => {
      queryClient.setQueryData<InfiniteData<ChatMessage[]>>(messagingKeys.messages(message.conversationId), (data) =>
        appendMessageToCache(data, message),
      );
      queryClient.setQueryData<Conversation[]>(messagingKeys.conversations(), (convs) =>
        updateConversationPreviewInCache(convs, message),
      );
      void queryClient.invalidateQueries({ queryKey: messagingKeys.conversations() });
      void queryClient.invalidateQueries({ queryKey: messagingKeys.unread() });
    };
    const onRead = () => {
      void queryClient.invalidateQueries({ queryKey: messagingKeys.conversations() });
      void queryClient.invalidateQueries({ queryKey: messagingKeys.unread() });
    };
    // After a reconnect some messages may have been missed: reload what is on screen.
    const onReconnect = () => void queryClient.invalidateQueries({ queryKey: messagingKeys.all });

    socket.on('message:new', onMessage);
    socket.on('conversation:read', onRead);
    socket.on('connect', onReconnect);
    const appState = AppState.addEventListener('change', (status) => {
      if (status === 'active' && !socket.connected) socket.connect();
    });
    return () => {
      socket.off('message:new', onMessage);
      socket.off('conversation:read', onRead);
      socket.off('connect', onReconnect);
      appState.remove();
    };
  }, [socket, queryClient]);

  return null;
}

export function MessagingProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.sub ?? null;
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!userId) return undefined;
    const s = connectMessagingSocket();
    // Publishing the socket from the effect is the subscription itself; it is torn down below.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(s);
    return () => {
      disconnectMessagingSocket();
      setSocket(null);
    };
  }, [userId]);

  return (
    <CallProvider socket={socket}>
      {socket ? <RealtimeBridge socket={socket} /> : null}
      {children}
    </CallProvider>
  );
}
