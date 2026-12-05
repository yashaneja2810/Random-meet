import { supabase } from '../config/database.js';
import { onlineUsers } from '../config/redis.js';

// Get friends list
export const getFriends = async (req, res) => {
  try {
    const userId = req.user.id;
    const { status = 'accepted' } = req.query;

    const { data: friendships, error } = await supabase
      .from('friends')
      .select(`
        id,
        friend_id,
        status,
        created_at,
        friend:friend_id (
          id,
          username,
          profile_image_url,
          bio,
          is_online
        )
      `)
      .eq('user_id', userId)
      .eq('status', status)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Get friends error:', error);
      return res.status(500).json({ error: 'Failed to fetch friends' });
    }

    // Enhance with real-time online status
    const enhancedFriends = await Promise.all(
      friendships.map(async (friendship) => {
        const isOnline = await onlineUsers.isOnline(friendship.friend_id);
        return {
          ...friendship,
          friend: {
            ...friendship.friend,
            is_online: isOnline
          }
        };
      })
    );

    res.json({ friends: enhancedFriends });
  } catch (error) {
    console.error('Get friends error:', error);
    res.status(500).json({ error: 'Failed to fetch friends' });
  }
};

// Get pending friend requests (received)
export const getPendingRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const { data: requests, error } = await supabase
      .from('friends')
      .select(`
        id,
        user_id,
        status,
        created_at,
        requester:user_id (
          id,
          username,
          profile_image_url,
          bio,
          is_online
        )
      `)
      .eq('friend_id', userId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Get pending requests error:', error);
      return res.status(500).json({ error: 'Failed to fetch requests' });
    }

    // Enhance with real-time online status
    const enhancedRequests = await Promise.all(
      requests.map(async (request) => {
        const isOnline = await onlineUsers.isOnline(request.user_id);
        return {
          ...request,
          requester: {
            ...request.requester,
            is_online: isOnline
          }
        };
      })
    );

    res.json({ requests: enhancedRequests });
  } catch (error) {
    console.error('Get pending requests error:', error);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
};

// Send friend request
export const sendFriendRequest = async (req, res) => {
  try {
    const { friendId } = req.body;
    const userId = req.user.id;

    if (friendId === userId) {
      return res.status(400).json({ error: 'Cannot send friend request to yourself' });
    }

    // Check if user exists
    const { data: friendUser, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('id', friendId)
      .single();

    if (userError || !friendUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if friendship already exists
    const { data: existing, error: existingError } = await supabase
      .from('friends')
      .select('id, status, user_id, friend_id')
      .or(`and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`)
      .limit(2);

    if (existingError) {
      console.error('Check existing friendship error:', existingError);
      return res.status(500).json({ error: 'Unable to check friendship status' });
    }

    if (existing?.some((relationship) => relationship.status === 'blocked')) {
      return res.status(403).json({ error: 'Cannot send friend request' });
    }
    if (existing?.some((relationship) => relationship.status === 'accepted')) {
      return res.status(409).json({ error: 'Already friends' });
    }
    if (existing?.some((relationship) => relationship.status === 'pending')) {
      const alreadySent = existing.some(
        (relationship) => relationship.status === 'pending' && relationship.user_id === userId
      );
      return res.status(409).json({
        error: alreadySent ? 'Friend request already sent' : 'This user has already requested to be your friend'
      });
    }

    // Create friend request
    const { data: friendRequest, error } = await supabase
      .from('friends')
      .insert([{
        user_id: userId,
        friend_id: friendId,
        status: 'pending'
      }])
      .select()
      .single();

    if (error) {
      console.error('Send friend request error:', error);
      return res.status(500).json({ error: 'Failed to send friend request' });
    }

    res.status(201).json({ 
      message: 'Friend request sent',
      request: friendRequest 
    });
  } catch (error) {
    console.error('Send friend request error:', error);
    res.status(500).json({ error: 'Failed to send friend request' });
  }
};

// Accept friend request
export const acceptFriendRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Find the friend request
    const { data: friendRequest, error: findError } = await supabase
      .from('friends')
      .select('*')
      .eq('id', id)
      .eq('friend_id', userId)
      .eq('status', 'pending')
      .single();

    if (findError || !friendRequest) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    const { data: reverseRelationship, error: reverseError } = await supabase
      .from('friends')
      .select('id, status')
      .eq('user_id', userId)
      .eq('friend_id', friendRequest.user_id)
      .maybeSingle();

    if (reverseError) {
      console.error('Check reciprocal friendship error:', reverseError);
      return res.status(500).json({ error: 'Unable to accept friend request' });
    }
    if (reverseRelationship?.status === 'blocked') {
      return res.status(403).json({ error: 'This user is blocked' });
    }

    // Update status to accepted
    const { error: updateError } = await supabase
      .from('friends')
      .update({ status: 'accepted' })
      .eq('id', id);

    if (updateError) {
      console.error('Accept friend request error:', updateError);
      return res.status(500).json({ error: 'Failed to accept friend request' });
    }

    // Ensure the reciprocal record exists, including when both users requested
    // each other at nearly the same time.
    const { error: reciprocalError } = await supabase
      .from('friends')
      .upsert([{
        user_id: userId,
        friend_id: friendRequest.user_id,
        status: 'accepted'
      }], { onConflict: 'user_id,friend_id' });

    if (reciprocalError) {
      console.error('Create reciprocal friendship error:', reciprocalError);
      const { error: rollbackError } = await supabase
        .from('friends')
        .update({ status: 'pending' })
        .eq('id', id)
        .eq('friend_id', userId);
      if (rollbackError) console.error('Friend request rollback error:', rollbackError);
      return res.status(500).json({ error: 'Failed to complete friendship' });
    }

    res.json({ message: 'Friend request accepted' });
  } catch (error) {
    console.error('Accept friend request error:', error);
    res.status(500).json({ error: 'Failed to accept friend request' });
  }
};

// Reject friend request
export const rejectFriendRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const { error } = await supabase
      .from('friends')
      .delete()
      .eq('id', id)
      .eq('friend_id', userId)
      .eq('status', 'pending');

    if (error) {
      console.error('Reject friend request error:', error);
      return res.status(500).json({ error: 'Failed to reject friend request' });
    }

    res.json({ message: 'Friend request rejected' });
  } catch (error) {
    console.error('Reject friend request error:', error);
    res.status(500).json({ error: 'Failed to reject friend request' });
  }
};

// Remove friend
export const removeFriend = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Delete both sides of the friendship
    const { error } = await supabase
      .from('friends')
      .delete()
      .or(`and(user_id.eq.${userId},friend_id.eq.${id}),and(user_id.eq.${id},friend_id.eq.${userId})`);

    if (error) {
      console.error('Remove friend error:', error);
      return res.status(500).json({ error: 'Failed to remove friend' });
    }

    res.json({ message: 'Friend removed' });
  } catch (error) {
    console.error('Remove friend error:', error);
    res.status(500).json({ error: 'Failed to remove friend' });
  }
};

// Check friendship status
export const checkFriendshipStatus = async (req, res) => {
  try {
    const { userId: targetUserId } = req.params;
    const userId = req.user.id;

    const { data: friendships, error } = await supabase
      .from('friends')
      .select('status')
      .or(`and(user_id.eq.${userId},friend_id.eq.${targetUserId}),and(user_id.eq.${targetUserId},friend_id.eq.${userId})`)
      .limit(2);

    if (error) {
      console.error('Check friendship query error:', error);
      return res.status(500).json({ error: 'Failed to check friendship status' });
    }

    const statuses = (friendships || []).map((friendship) => friendship.status);
    const status = statuses.includes('blocked')
      ? 'blocked'
      : statuses.includes('accepted')
        ? 'accepted'
        : statuses.includes('pending')
          ? 'pending'
          : 'none';

    return res.json({ status, isFriend: status === 'accepted' });
  } catch (error) {
    console.error('Check friendship error:', error);
    res.status(500).json({ error: 'Failed to check friendship status' });
  }
};
