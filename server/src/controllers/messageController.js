import { supabase } from '../config/database.js';

// Get message history with a user
export const getMessages = async (req, res) => {
  try {
    const { userId: otherUserId } = req.params;
    const userId = req.user.id;
    const { limit = 50, offset = 0 } = req.query;

    // Get messages between users
    const { data: messages, error } = await supabase
      .from('messages')
      .select(`
        id,
        sender_id,
        receiver_id,
        content,
        is_read,
        created_at,
        sender:sender_id (username, profile_image_url)
      `)
      .or(`and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`)
      .order('created_at', { ascending: false })
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (error) {
      console.error('Get messages error:', error);
      return res.status(500).json({ error: 'Failed to fetch messages' });
    }

    // Mark messages as read
    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('sender_id', otherUserId)
      .eq('receiver_id', userId)
      .eq('is_read', false);

    res.json({ messages });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
};

// Send message
export const sendMessage = async (req, res) => {
  try {
    const { receiverId, content } = req.body;
    const userId = req.user.id;

    if (receiverId === userId) {
      return res.status(400).json({ error: 'Cannot send message to yourself' });
    }

    const { data: friendships, error: friendshipError } = await supabase
      .from('friends')
      .select('id')
      .or(`and(user_id.eq.${userId},friend_id.eq.${receiverId}),and(user_id.eq.${receiverId},friend_id.eq.${userId})`)
      .eq('status', 'accepted')
      .limit(1);

    if (friendshipError) {
      console.error('Check message friendship error:', friendshipError);
      return res.status(500).json({ error: 'Unable to verify this conversation' });
    }

    if (!friendships?.length) {
      return res.status(403).json({ error: 'You can only message an accepted friend' });
    }

    // Check if receiver exists
    const { data: receiver, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('id', receiverId)
      .single();

    if (userError || !receiver) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Create message
    const { data: message, error } = await supabase
      .from('messages')
      .insert([{
        sender_id: userId,
        receiver_id: receiverId,
        content
      }])
      .select(`
        id,
        sender_id,
        receiver_id,
        content,
        is_read,
        created_at,
        sender:sender_id (username, profile_image_url)
      `)
      .single();

    if (error) {
      console.error('Send message error:', error);
      return res.status(500).json({ error: 'Failed to send message' });
    }

    res.status(201).json({ 
      message: 'Message sent',
      data: message 
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
};

// Get conversations list
export const getConversations = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get latest message with each user
    const { data: conversations, error } = await supabase.rpc('get_conversations', {
      current_user_id: userId
    });

    if (error) {
      // Fallback to manual query if RPC doesn't exist
      const { data: sentMessages } = await supabase
        .from('messages')
        .select('receiver_id, created_at')
        .eq('sender_id', userId)
        .order('created_at', { ascending: false });

      const { data: receivedMessages } = await supabase
        .from('messages')
        .select('sender_id, created_at')
        .eq('receiver_id', userId)
        .order('created_at', { ascending: false });

      // Combine and deduplicate
      const userIds = new Set();
      const allMessages = [...(sentMessages || []), ...(receivedMessages || [])];
      
      allMessages.forEach(msg => {
        const otherId = msg.receiver_id || msg.sender_id;
        if (otherId !== userId) {
          userIds.add(otherId);
        }
      });

      // Get user details
      const { data: users } = await supabase
        .from('users')
        .select('id, username, profile_image_url, is_online')
        .in('id', Array.from(userIds));

      return res.json({ conversations: users || [] });
    }

    res.json({ conversations: conversations || [] });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
};

// Get unread message count
export const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const { count, error } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Get unread count error:', error);
      return res.status(500).json({ error: 'Failed to fetch unread count' });
    }

    res.json({ unreadCount: count || 0 });
  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({ error: 'Failed to fetch unread count' });
  }
};

// Mark messages as read
export const markAsRead = async (req, res) => {
  try {
    const { senderId } = req.body;
    const userId = req.user.id;

    const { error } = await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('sender_id', senderId)
      .eq('receiver_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Mark as read error:', error);
      return res.status(500).json({ error: 'Failed to mark messages as read' });
    }

    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ error: 'Failed to mark messages as read' });
  }
};
