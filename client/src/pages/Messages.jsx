import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Send, ArrowLeft, Loader2 } from 'lucide-react';
import { messagesAPI, friendsAPI } from '../utils/api';
import { getSocket, socketOn, socketOff } from '../utils/socket';
import { useAuthStore } from '../store/useAuthStore';

const Messages = () => {
  const { userId: chatUserId } = useParams();
  const { user: currentUser } = useAuthStore();
  const navigate = useNavigate();
  
  const [friends, setFriends] = useState([]);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [loadError, setLoadError] = useState('');
  const messagesEndRef = useRef(null);
  const selectedFriendRef = useRef(selectedFriend);
  const messageRequestRef = useRef(0);

  useEffect(() => {
    selectedFriendRef.current = selectedFriend;
  }, [selectedFriend]);

  useEffect(() => {
    loadFriends();

    // Socket listeners
    socketOn('message:new', handleNewMessage);
    return () => {
      socketOff('message:new', handleNewMessage);
    };
  }, []);

  useEffect(() => {
    if (chatUserId && friends.length > 0) {
      const friend = friends.find(f => f.friend_id === chatUserId);
      if (friend) {
        selectFriend(friend);
      }
    }
  }, [chatUserId, friends]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadFriends = async () => {
    try {
      const { data } = await friendsAPI.getFriends();
      setFriends(data.friends);
    } catch (error) {
      console.error('Failed to load friends:', error);
    }
  };

  const selectFriend = async (friend) => {
    const requestId = ++messageRequestRef.current;
    setSelectedFriend(friend);
    setMessages([]);
    setLoading(true);
    setLoadError('');
    
    try {
      const { data } = await messagesAPI.getMessages(friend.friend_id);
      if (requestId !== messageRequestRef.current) return;
      setMessages((currentMessages) => {
        const byId = new Map(data.messages.map((message) => [message.id, message]));
        currentMessages.forEach((message) => byId.set(message.id, message));
        return [...byId.values()].sort(
          (a, b) => new Date(a.created_at) - new Date(b.created_at)
        );
      });
      
      // Mark as read
      try {
        await messagesAPI.markAsRead(friend.friend_id);
      } catch (error) {
        console.error('Failed to mark messages as read:', error);
      }
    } catch (error) {
      console.error('Failed to load messages:', error);
      if (requestId === messageRequestRef.current) {
        setLoadError('Could not load this conversation. Please try again.');
      }
    } finally {
      if (requestId === messageRequestRef.current) setLoading(false);
    }
  };

  const handleNewMessage = (message) => {
    const activeFriend = selectedFriendRef.current;
    if (activeFriend &&
        (message.sender_id === activeFriend.friend_id ||
         message.receiver_id === activeFriend.friend_id)) {
      setMessages((prev) => prev.some((item) => item.id === message.id) ? prev : [...prev, message]);
      
      // Mark as read if from selected friend
      if (message.sender_id === activeFriend.friend_id) {
        messagesAPI.markAsRead(activeFriend.friend_id).catch((error) => {
          console.error('Failed to mark messages as read:', error);
        });
      }
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!messageInput.trim() || !selectedFriend || sending) return;

    const content = messageInput.trim();
    setSending(true);
    setSendError('');

    try {
      const socket = getSocket();
      socket.timeout(10000).emit('message:send', {
        receiverId: selectedFriend.friend_id,
        content,
      }, (timeoutError, response) => {
        setSending(false);
        if (timeoutError || response?.error) {
          setSendError(response?.error || 'Message delivery timed out. Please try again.');
          return;
        }

        setMessageInput('');
        const message = response.message;
        setMessages((prev) => prev.some((item) => item.id === message.id) ? prev : [...prev, message]);
      });
    } catch (error) {
      console.error('Failed to send message:', error);
      setSending(false);
      setSendError('Could not send your message. Check your connection and try again.');
    }
  };

  return (
    <div className="flex h-[calc(100dvh-10rem)] min-h-[360px] overflow-hidden bg-dark-bg md:m-4 md:h-[calc(100dvh-2rem)] md:rounded-3xl md:border md:border-white/10 md:bg-[#17191c]/65 md:shadow-2xl md:backdrop-blur-2xl">
      {/* Friends List Sidebar */}
      <div className={`flex w-full flex-col border-r border-white/[0.07] bg-[#191c20]/75 backdrop-blur-xl lg:w-80 ${
        selectedFriend ? 'hidden lg:flex' : 'flex'
      }`}>
        <div className="border-b border-white/[0.07] p-5 sm:p-6">
          <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.18em] text-gray-500">Stay in touch</p>
          <h2 className="text-xl font-semibold tracking-tight text-white">Messages</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {friends.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-gray-400 mb-4">No friends yet</p>
              <button
                onClick={() => navigate('/friends')}
                className="btn btn-primary"
              >
                Find Friends
              </button>
            </div>
          ) : (
            friends.map((friend) => (
              <button
                key={friend.id}
                onClick={() => selectFriend(friend)}
                className={`flex w-full items-center gap-3 border-b border-white/[0.04] p-4 text-left transition-colors hover:bg-white/[0.045] ${
                  selectedFriend?.id === friend.id ? 'bg-white/[0.075]' : ''
                }`}
              >
                <div className="relative">
                  {friend.friend.profile_image_url ? (
                    <img
                      src={friend.friend.profile_image_url}
                      alt={friend.friend.username}
                      className="h-12 w-12 rounded-full border border-white/10 object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.08]">
                      <span className="text-lg font-bold text-white">
                        {friend.friend.username[0].toUpperCase()}
                      </span>
                    </div>
                  )}
                  {friend.friend.is_online && (
                    <div className="status-online absolute -bottom-1 -right-1"></div>
                  )}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <h3 className="font-semibold text-white truncate">
                    {friend.friend.username}
                  </h3>
                  <p className="text-sm text-gray-400 truncate">
                    {friend.friend.is_online ? 'Online' : 'Offline'}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className={`flex min-w-0 flex-1 flex-col ${
        !selectedFriend ? 'hidden lg:flex' : 'flex'
      }`}>
        {selectedFriend ? (
          <>
            {/* Chat Header */}
            <div className="flex items-center gap-4 border-b border-white/[0.07] bg-[#191c20]/65 p-4 backdrop-blur-xl">
              <button
                onClick={() => {
                  messageRequestRef.current += 1;
                  setSelectedFriend(null);
                  setMessages([]);
                  setLoading(false);
                  setLoadError('');
                }}
                aria-label="Back to conversations"
                className="rounded-xl p-2 text-gray-400 transition hover:bg-white/[0.07] hover:text-white lg:hidden"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              
              <div className="relative">
                {selectedFriend.friend.profile_image_url ? (
                  <img
                    src={selectedFriend.friend.profile_image_url}
                    alt={selectedFriend.friend.username}
                    className="h-10 w-10 rounded-full border border-white/10 object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.08]">
                    <span className="font-bold text-white">
                      {selectedFriend.friend.username[0].toUpperCase()}
                    </span>
                  </div>
                )}
                {selectedFriend.friend.is_online && (
                  <div className="status-online absolute -bottom-1 -right-1"></div>
                )}
              </div>
              
              <div className="flex-1">
                <h3 className="font-semibold text-white">
                  {selectedFriend.friend.username}
                </h3>
                <p className="text-sm text-gray-400">
                  {selectedFriend.friend.is_online ? 'Online' : 'Offline'}
                </p>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-4 overflow-y-auto bg-black/[0.08] p-4 sm:p-6">
              {loading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-gray-300" />
                </div>
              ) : loadError ? (
                <div className="text-center py-12">
                  <p className="text-accent-red">{loadError}</p>
                  <button
                    onClick={() => selectFriend(selectedFriend)}
                    className="btn btn-secondary mt-4"
                  >
                    Try again
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-400">No messages yet</p>
                  <p className="text-sm text-gray-500 mt-2">
                    Send a message to start the conversation
                  </p>
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.sender_id === currentUser.id
                        ? 'justify-end'
                        : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-md px-4 py-3 rounded-2xl ${
                        message.sender_id === currentUser.id
                          ? 'border border-white/70 bg-white text-[#151719]'
                          : 'border border-white/[0.07] bg-white/[0.055] text-gray-100'
                      }`}
                    >
                      <p>{message.content}</p>
                      <p className="text-xs opacity-70 mt-1">
                        {new Date(message.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <form onSubmit={sendMessage} className="border-t border-white/[0.07] bg-[#191c20]/80 p-4 backdrop-blur-xl">
              {sendError && <p role="alert" className="mb-2 text-sm text-red-300">{sendError}</p>}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="Type a message..."
                  className="input flex-1"
                  disabled={sending}
                />
                <button
                  type="submit"
                  disabled={!messageInput.trim() || sending}
                  className="btn btn-primary px-6"
                >
                  {sending ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.035]">
                <Send className="w-12 h-12 text-gray-600" />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">
                Select a conversation
              </h3>
              <p className="text-gray-400">
                Choose a friend to start messaging
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Messages;
