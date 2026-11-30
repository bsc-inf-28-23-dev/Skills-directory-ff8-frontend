
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

import api from '../services/api';
import './MessagesPage.css';

interface User {
  id: string;
  name: string;
  email?: string;
}

interface Message {
  id: string;
  content: string;
  sender: User;
  createdAt: string;
  isRead: boolean;
  conversation?: {
    id: string;
  };
}

interface Conversation {
  id: string;
  resident: User;
  provider: {
    id: string;
    user: User;
    category?: {
      name: string;
    };
  };
  lastMessageAt?: string | null;
}

interface MessagesReadEvent {
  conversationId: string;
  readerId: string;
}

function getCurrentUserId(): string {
  try {
    const storedUser = sessionStorage.getItem('user');
    return storedUser ? JSON.parse(storedUser).id : '';
  } catch {
    return '';
  }
}

function getDateKey(dateString: string): string {
  const date = new Date(dateString);

  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatMessageTime(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatMessageDate(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const today = new Date();
  const yesterday = new Date();

  yesterday.setDate(today.getDate() - 1);

  if (getDateKey(dateString) === getDateKey(today.toISOString())) {
    return 'Today';
  }

  if (getDateKey(dateString) === getDateKey(yesterday.toISOString())) {
    return 'Yesterday';
  }

  return date.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year:
      date.getFullYear() !== today.getFullYear()
        ? 'numeric'
        : undefined,
  });
}

function MessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');

  // Stores IDs of conversations that have unread messages.
  const [unreadConversationIds, setUnreadConversationIds] =
    useState<Set<string>>(new Set());

  const socketRef = useRef<Socket | null>(null);
  const currentConversationIdRef = useRef<string | null>(null);

  const currentUserId = getCurrentUserId();

  useEffect(() => {
    let mounted = true;

    async function loadConversations() {
      try {
        const response = await api.get<Conversation[]>('/conversations');

        if (mounted) {
          setConversations(response.data);
        }
      } catch {
        if (mounted) {
          setError('Could not load your conversations.');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    // Check each conversation for unread incoming messages.
    async function loadUnreadStatuses(
      conversationList: Conversation[],
    ) {
      try {
        const results = await Promise.all(
          conversationList.map(async (conversation) => {
            try {
              const response = await api.get<Message[]>(
                `/messages/conversation/${conversation.id}`,
              );

              const hasUnread = response.data.some(
                (message) =>
                  message.sender.id !== currentUserId &&
                  !message.isRead,
              );

              return {
                conversationId: conversation.id,
                hasUnread,
              };
            } catch {
              return {
                conversationId: conversation.id,
                hasUnread: false,
              };
            }
          }),
        );

        if (!mounted) return;

        setUnreadConversationIds(
          new Set(
            results
              .filter(
                (result) =>
                  result.hasUnread &&
                  currentConversationIdRef.current !==
                    result.conversationId,
              )
              .map((result) => result.conversationId),
          ),
        );
      } catch {
        // Keep the page usable if unread-status checking fails.
      }
    }

    async function initialiseConversations() {
      try {
        const response = await api.get<Conversation[]>('/conversations');

        if (!mounted) return;

        setConversations(response.data);

        void loadUnreadStatuses(response.data);
      } catch {
        if (mounted) {
          setError('Could not load your conversations.');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void initialiseConversations();

    const token = sessionStorage.getItem('accessToken');

    if (!token) {
      if (mounted) {
        queueMicrotask(() => {
          if (mounted) {
            setError('Your login session has expired. Please sign in again.');
          }
        });
      }

      return () => {
        mounted = false;
      };
    }

    const socket = io('http://localhost:3000/messages', {
      auth: {
        token,
      },
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      if (!mounted) return;

      setConnected(true);

      const conversationId = currentConversationIdRef.current;

      if (conversationId) {
        socket.emit('joinConversation', {
          conversationId,
        });
      }
    });

    socket.on('disconnect', () => {
      if (mounted) {
        setConnected(false);
      }
    });

    socket.on('connect_error', () => {
      if (mounted) {
        setConnected(false);
        setError('Could not connect to real-time messaging.');
      }
    });

    // Receive new messages in real time.
    socket.on('newMessage', (message: Message) => {
      if (!mounted) return;

      const conversationId = message.conversation?.id;
      const isIncoming = message.sender.id !== currentUserId;
      const currentlyOpen = currentConversationIdRef.current;

      if (conversationId && isIncoming) {
        if (conversationId === currentlyOpen) {
          // The conversation is open, so mark the message as read.
          setMessages((previous) => {
            const exists = previous.some(
              (item) => item.id === message.id,
            );

            return exists ? previous : [...previous, message];
          });

          socket.emit('markConversationRead', {
            conversationId,
          });
        } else {
          // A message arrived in another conversation.
          setUnreadConversationIds((previous) => {
            const updated = new Set(previous);
            updated.add(conversationId);
            return updated;
          });
        }
      } else if (conversationId === currentlyOpen) {
        setMessages((previous) => {
          const exists = previous.some(
            (item) => item.id === message.id,
          );

          return exists ? previous : [...previous, message];
        });
      }

      // Refresh the conversation list without resetting unread indicators.
      void loadConversations();
    });

    // Receive read receipts in real time.
    socket.on('messagesRead', (data: MessagesReadEvent) => {
      if (!mounted) return;

      const conversationId = currentConversationIdRef.current;

      if (
        data.conversationId === conversationId &&
        data.readerId !== currentUserId
      ) {
        setMessages((previous) =>
          previous.map((message) =>
            message.sender.id === currentUserId
              ? { ...message, isRead: true }
              : message,
          ),
        );
      }
    });

    socket.on('error', (message: string) => {
      if (!mounted) return;

      setError(
        typeof message === 'string'
          ? message
          : 'A messaging error occurred.',
      );
    });

    return () => {
      mounted = false;
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Join the selected conversation when it changes.
  useEffect(() => {
    currentConversationIdRef.current = selected?.id ?? null;

    const socket = socketRef.current;

    if (socket?.connected && selected) {
      socket.emit('joinConversation', {
        conversationId: selected.id,
      });
    }
  }, [selected]);

  async function openConversation(conversation: Conversation) {
    currentConversationIdRef.current = conversation.id;

    setSelected(conversation);
    setMessages([]);
    setError('');

    // Remove the notification dot immediately.
    setUnreadConversationIds((previous) => {
      const updated = new Set(previous);
      updated.delete(conversation.id);
      return updated;
    });

    const socket = socketRef.current;

    if (socket?.connected) {
      socket.emit('joinConversation', {
        conversationId: conversation.id,
      });
    }

    try {
      const response = await api.get<Message[]>(
        `/messages/conversation/${conversation.id}`,
      );

      if (currentConversationIdRef.current === conversation.id) {
        setMessages(response.data);

        // Mark the conversation as read when opened.
        if (socket?.connected) {
          socket.emit('markConversationRead', {
            conversationId: conversation.id,
          });
        }
      }
    } catch {
      if (currentConversationIdRef.current === conversation.id) {
        setError('Could not load messages for this conversation.');
      }
    }
  }

  function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const socket = socketRef.current;

    if (!selected || !content.trim() || sending) {
      return;
    }

    if (!socket?.connected) {
      setError('You are not connected. Please wait for reconnection.');
      return;
    }

    setSending(true);
    setError('');

    socket.emit('sendMessage', {
      conversationId: selected.id,
      content: content.trim(),
    });

    setContent('');
    setSending(false);
  }

  function getOtherParticipant(conversation: Conversation): string {
    if (conversation.resident.id === currentUserId) {
      return conversation.provider.user.name;
    }

    return conversation.resident.name;
  }

  if (loading) {
    return <main className="messages-page">Loading conversations...</main>;
  }

  return (
    <main className="messages-page">
      <header className="messages-header">
        <div>
          <h1>Messages</h1>
          <p>Communicate with service providers and residents.</p>

          <span
            className={`connection-status ${
              connected ? 'online' : 'offline'
            }`}
          >
            {connected ? 'Real-time connected' : 'Connecting...'}
          </span>
        </div>

        <a href="/dashboard">Back to Dashboard</a>
      </header>

      <section className="messages-layout">
        <aside className="conversation-sidebar">
          <h2>Your Conversations</h2>

          {conversations.length === 0 ? (
            <p className="empty-state">
              You have no conversations yet.
            </p>
          ) : (
            conversations.map((conversation) => {
              const hasUnread = unreadConversationIds.has(conversation.id);

              return (
                <button
                  key={conversation.id}
                  className={`conversation-item ${
                    selected?.id === conversation.id ? 'active' : ''
                  } ${hasUnread ? 'has-unread' : ''}`}
                  onClick={() => void openConversation(conversation)}
                >
                  <div className="conversation-title-row">
                    <strong>
                      {getOtherParticipant(conversation)}
                    </strong>

                    {hasUnread && (
                      <span
                        className="conversation-unread-dot"
                        title="New unread message"
                        aria-label="New unread message"
                      />
                    )}
                  </div>

                  <span>
                    {conversation.provider.category?.name ??
                      'Service provider'}
                  </span>
                </button>
              );
            })
          )}
        </aside>

        <section className="chat-panel">
          {!selected ? (
            <div className="chat-placeholder">
              <h2>Select a conversation</h2>
              <p>Choose a conversation to view your messages.</p>
            </div>
          ) : (
            <>
              <div className="chat-header">
                <h2>{getOtherParticipant(selected)}</h2>
                <span>Skillz Directory messaging</span>
              </div>

              <div className="message-list">
                {messages.length === 0 ? (
                  <p className="empty-state">
                    No messages yet. Start chatting!
                  </p>
                ) : (
                  messages.map((message, index) => {
                    const isMine = message.sender.id === currentUserId;

                    const previousMessage = messages[index - 1];

                    const showDate =
                      !previousMessage ||
                      getDateKey(previousMessage.createdAt) !==
                        getDateKey(message.createdAt);

                    return (
                      <div
                        key={message.id}
                        className={`message-row ${
                          isMine ? 'sent-row' : 'received-row'
                        }`}
                      >
                        {showDate && (
                          <div className="message-date-separator">
                            <span>
                              {formatMessageDate(message.createdAt)}
                            </span>
                          </div>
                        )}

                        <div
                          className={`message-bubble ${
                            isMine ? 'sent' : 'received'
                          }`}
                        >
                          <p>{message.content}</p>

                          <small className="message-meta">
                            {formatMessageTime(message.createdAt)}

                            {isMine && (
                              <span
                                className={`message-read-status ${
                                  message.isRead ? 'read' : ''
                                }`}
                                title={
                                  message.isRead ? 'Read' : 'Sent'
                                }
                              >
                                {message.isRead ? '✓✓' : '✓'}
                              </span>
                            )}
                          </small>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                className="message-form"
                onSubmit={sendMessage}
              >
                <input
                  type="text"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="Write a message..."
                  maxLength={5000}
                />

                <button
                  type="submit"
                  disabled={!content.trim() || sending || !connected}
                >
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      </section>

      {error && <p className="messages-error">{error}</p>}
    </main>
  );
}

export default MessagesPage;
