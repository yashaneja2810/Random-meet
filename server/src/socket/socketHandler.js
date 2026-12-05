import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { sessions, onlineUsers, activeCalls, skipCooldown } from '../config/redis.js';
import { supabase } from '../config/database.js';

const pendingMatches = new Map();
const MATCH_DECISION_WINDOW_MS = 6000;

export const initializeSocket = (io) => {
  // Middleware for socket authentication
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const userId = await sessions.get(decoded.sessionId);

      if (!userId || userId !== decoded.userId) {
        return next(new Error('Invalid session'));
      }

      // Attach user data to socket
      socket.userId = userId;
      socket.sessionId = decoded.sessionId;
      
      next();
    } catch (error) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;
    console.log(`User connected: ${userId} (${socket.id})`);

    // Add user to online users
    await onlineUsers.setOnline(userId, socket.id);

    // Update database online status
    await supabase
      .from('users')
      .update({ is_online: true })
      .eq('id', userId);

    // Notify friends of online status
    const { data: friends } = await supabase
      .from('friends')
      .select('friend_id')
      .eq('user_id', userId)
      .eq('status', 'accepted');

    if (friends) {
      for (const friend of friends) {
        const friendSocketId = await onlineUsers.getSocketId(friend.friend_id);
        if (friendSocketId) {
          io.to(friendSocketId).emit('friend:online', { userId });
        }
      }
    }

    // Join user's personal room
    socket.join(`user:${userId}`);

    // === Matching & Discovery Events (Omegle-style) ===
    
    // User enters matching queue
    socket.on('matching:enter', async (data) => {
      try {
        if (socket.matchingData || socket.pendingMatchId) {
          return socket.emit('matching:error', { error: 'Already in the matching queue' });
        }

        const { targetUserId } = data || {};
        const { data: profileData, error: profileError } = await supabase
          .from('users')
          .select('id, username, profile_image_url, bio')
          .eq('id', userId)
          .single();

        if (profileError || !profileData) {
          return socket.emit('matching:error', { error: 'Unable to load your profile' });
        }

        if (!profileData.profile_image_url) {
          return socket.emit('matching:error', {
            code: 'PROFILE_PHOTO_REQUIRED',
            error: 'Take and save a profile photo before discovering people.'
          });
        }
        
        // Add to matching queue
        socket.matchingData = {
          userId,
          profileData,
          targetUserId: typeof targetUserId === 'string' ? targetUserId : null,
          joinedAt: Date.now()
        };
        
        socket.matchingRoom = 'matching-queue';
        socket.join(socket.matchingRoom);
        
        console.log(`User ${userId} entered matching queue`);
        
        // Try to find immediate match
        const match = await findMatch(socket, targetUserId);
        
        if (match) {
          await handleMatch(socket, match);
        } else if (socket.matchingRoom && !socket.pendingMatchId) {
          // No match yet, notify queue position
          const queueSize = await getQueueSize();
          if (!socket.matchingRoom || socket.pendingMatchId) return;
          socket.emit('matching:queue-update', { queueSize });
          
          setMatchingTimeout(socket);
        }
        
        // Broadcast to others that someone new joined
        if (socket.matchingRoom) {
          socket.to(socket.matchingRoom).emit('matching:queue-update', { 
            queueSize: await getQueueSize() 
          });
        }
        
      } catch (error) {
        console.error('Matching enter error:', error);
        socket.emit('matching:error', { error: 'Failed to enter matching queue' });
      }
    });

    // User leaves matching queue
    socket.on('matching:leave', async () => {
      if (socket.pendingMatchId) {
        await cancelPendingMatch(socket.pendingMatchId, { leavingSocket: socket });
        return;
      }

      if (socket.matchingRoom) {
        socket.leave(socket.matchingRoom);
        
        if (socket.matchTimeout) {
          clearTimeout(socket.matchTimeout);
        }
        
        socket.matchingRoom = null;
        socket.matchingData = null;
        socket.matchTimeout = null;
        
        // Update queue size for others
        const queueSize = await getQueueSize();
        io.to('matching-queue').emit('matching:queue-update', { queueSize });
      }
    });

    socket.on('matching:respond', async (data = {}) => {
      const { proposalId, decision } = data || {};
      const proposal = pendingMatches.get(proposalId);
      if (
        !proposal ||
        proposal.resolving ||
        !proposal.sockets.includes(socket) ||
        !['match', 'skip'].includes(decision)
      ) {
        return;
      }

      if (Date.now() >= proposal.deadlineAt) {
        await confirmMatch(proposalId);
        return;
      }

      if (decision === 'skip') {
        await cancelPendingMatch(proposalId, { skippedBy: socket });
        return;
      }

      proposal.acceptedUserIds.add(socket.userId);
      if (proposal.acceptedUserIds.size === 2) {
        await confirmMatch(proposalId);
      }
    });

    // === Video Call Events ===

    // Join the call after local media is ready. Both participants must join
    // before either peer starts exchanging WebRTC signals.
    socket.on('call:join', async (data, acknowledge = () => {}) => {
      try {
        const { callId } = data || {};
        const existingCall = await activeCalls.getCall(callId);
        const participants = existingCall?.participants || [];

        if (!existingCall || !participants.includes(userId) || existingCall.status === 'ended') {
          return acknowledge({ error: 'Call not found or access denied' });
        }

        const peerId = participants.find((participantId) => participantId !== userId);
        await socket.join(`call:${callId}`);
        const callData = await activeCalls.markReady(callId, userId);
        if (!callData) {
          await socket.leave(`call:${callId}`);
          return acknowledge({ error: 'Call not found or access denied' });
        }

        acknowledge({
          success: true,
          peerId,
          peer: callData.profiles[peerId],
          peerMediaState: callData.mediaStates?.[peerId] || { muted: false, videoOff: false },
          initiatorId: callData.initiatorId,
          waitingForPeer: callData.status !== 'active'
        });

        if (callData.status === 'active') {
          io.to(`call:${callId}`).emit('call:ready', {
            callId,
            initiatorId: callData.initiatorId
          });
        }
      } catch (error) {
        console.error('Call join error:', error);
        acknowledge({ error: 'Failed to join call' });
      }
    });

    // Relay WebRTC offer/answer and ICE candidates only to the other call participant.
    socket.on('call:signal', async (data) => {
      try {
        const { callId, signal } = data || {};
        const callData = await activeCalls.getCall(callId);
        if (
          !callData ||
          callData.status !== 'active' ||
          !callData.participants.includes(userId) ||
          !signal
        ) {
          return socket.emit('call:error', { error: 'Invalid call signal' });
        }

        socket.to(`call:${callId}`).emit('call:signal', {
            callId,
            from: userId,
            signal
        });
      } catch (error) {
        console.error('Call signal error:', error);
        socket.emit('call:error', { error: 'Failed to relay call signal' });
      }
    });

    socket.on('call:connected', async ({ callId } = {}) => {
      try {
        const callData = await activeCalls.getCall(callId);
        if (!callData || callData.status !== 'active' || !callData.participants.includes(userId)) {
          return;
        }

        if (!callData.connectedAt) {
          callData.connectedAt = Date.now();
          await activeCalls.setCall(callId, callData);
        }

        io.to(`call:${callId}`).emit('call:peer-connected', { callId });
      } catch (error) {
        console.error('Call connected error:', error);
      }
    });

    socket.on('call:media-state', async (data, acknowledge = () => {}) => {
      try {
        const { callId, muted, videoOff } = data || {};
        if (
          typeof callId !== 'string' ||
          !callId ||
          typeof muted !== 'boolean' ||
          typeof videoOff !== 'boolean'
        ) {
          return acknowledge({ error: 'Media state is invalid' });
        }

        const updatedCall = await activeCalls.updateMediaState(callId, userId, { muted, videoOff });
        if (!updatedCall) {
          return acknowledge({ error: 'You are not a participant in this active call' });
        }

        socket.to(`call:${callId}`).emit('call:peer-media-state', {
          callId,
          muted,
          videoOff
        });
        acknowledge({ success: true });
      } catch (error) {
        console.error('Call media state update error:', error);
        acknowledge({ error: 'Failed to update call media state' });
      }
    });

    socket.on('call:chat:send', async (data, acknowledge = () => {}) => {
      try {
        const { callId, content } = data || {};
        if (
          typeof callId !== 'string' ||
          !callId ||
          typeof content !== 'string' ||
          !content.trim() ||
          content.length > 2000
        ) {
          return acknowledge({ error: 'Message details are invalid' });
        }

        const callData = await activeCalls.getCall(callId);
        if (
          !callData ||
          callData.status !== 'active' ||
          !callData.participants.includes(userId)
        ) {
          return acknowledge({ error: 'You are not a participant in this active call' });
        }

        const message = {
          id: randomUUID(),
          callId,
          senderId: userId,
          senderName: callData.profiles?.[userId]?.username || 'Participant',
          content: content.trim(),
          createdAt: new Date().toISOString(),
        };
        io.to(`call:${callId}`).emit('call:chat:message', message);
        acknowledge({ success: true });
      } catch (error) {
        console.error('Call chat message error:', error);
        acknowledge({ error: 'Failed to send call message' });
      }
    });

    // Let the other call participant accept or reject an in-call friend request.
    socket.on('call:connect-request', async ({ callId } = {}) => {
      try {
        const callData = await activeCalls.getCall(callId);
        if (!callData || callData.status !== 'active' || !callData.participants.includes(userId)) {
          return socket.emit('call:error', { error: 'Unable to send a connection request' });
        }

        const alreadyPending = callData.connectRequests?.includes(userId);
        if (!alreadyPending) {
          callData.connectRequests = [...new Set([...(callData.connectRequests || []), userId])];
          await activeCalls.setCall(callId, callData);
          socket.to(`call:${callId}`).emit('call:connect-requested', { callId, requesterId: userId });
        }
        socket.emit('call:connect-pending', { callId });
      } catch (error) {
        console.error('Call connection request error:', error);
        socket.emit('call:error', { error: 'Unable to send a connection request' });
      }
    });

    socket.on('call:connect-response', async (data, acknowledge = () => {}) => {
      try {
        const { callId, decision } = data || {};
        if (
          typeof callId !== 'string' ||
          !callId ||
          !['accept', 'reject'].includes(decision)
        ) {
          return acknowledge({ error: 'Friend request response is invalid' });
        }

        const callData = await activeCalls.getCall(callId);
        const requesterId = callData?.participants.find((participantId) => participantId !== userId);
        if (
          !callData ||
          callData.status !== 'active' ||
          !callData.participants.includes(userId) ||
          !requesterId ||
          !callData.connectRequests?.includes(requesterId)
        ) {
          return acknowledge({ error: 'There is no friend request to respond to' });
        }

        if (decision === 'accept') {
          const connected = await autoFriend(userId, requesterId, callId);
          if (!connected) {
            io.to(`call:${callId}`).emit('call:connect-failed', { callId });
            return acknowledge({ error: 'Unable to accept the friend request' });
          }
          callData.connectRequests = [];
          await activeCalls.setCall(callId, callData);
          io.to(`call:${callId}`).emit('call:auto-friended', { callId });
          return acknowledge({ success: true });
        }

        callData.connectRequests = callData.connectRequests.filter((requester) => requester !== requesterId);
        await activeCalls.setCall(callId, callData);
        socket.to(`call:${callId}`).emit('call:connect-rejected', { callId });
        acknowledge({ success: true });
      } catch (error) {
        console.error('Call friend request response error:', error);
        acknowledge({ error: 'Unable to respond to the friend request' });
      }
    });

    // End call
    socket.on('call:end', async (data) => {
      try {
        const { callId, skipped = false } = data || {};
        const callData = await activeCalls.getCall(callId);

        if (callData?.participants.includes(userId)) {
          let cooldownMinutes;
          if (skipped === true) {
            const peerUserId = callData.participants.find((participantId) => participantId !== userId);
            let peerSocket = null;
            try {
              const peerSocketId = peerUserId ? await onlineUsers.getSocketId(peerUserId) : null;
              peerSocket = peerSocketId ? io.sockets.sockets.get(peerSocketId) : null;
            } catch (error) {
              console.error('Unable to load skipped participant socket:', error);
            }
            cooldownMinutes = await applyPairSkipCooldownToUsers(
              callData.participants,
              peerSocket ? [socket, peerSocket] : [socket]
            );
          }

          const duration = callData.connectedAt
            ? Math.floor((Date.now() - callData.connectedAt) / 1000)
            : 0;
          
          if (callData.connectedAt) {
            const { error } = await supabase
              .from('call_history')
              .insert([{
                user1_id: callData.participants[0],
                user2_id: callData.participants[1],
                duration,
                call_type: callData.type || 'random'
              }]);
            if (error) console.error('Failed to save call history:', error);
          }

          io.to(`call:${callId}`).emit('call:ended', {
            callId,
            reason: skipped === true ? 'skipped' : 'ended',
            cooldownMinutes
          });
          await activeCalls.removeCall(callId);
        }
      } catch (error) {
        console.error('Call end error:', error);
      }
    });

    // === Messaging Events ===

    // Send message
    socket.on('message:send', async (data, acknowledge = () => {}) => {
      try {
        const { receiverId, content } = data || {};
        if (
          typeof receiverId !== 'string' ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(receiverId) ||
          receiverId === userId ||
          typeof content !== 'string' ||
          !content.trim() ||
          content.length > 2000
        ) {
          return acknowledge({ error: 'Message details are invalid' });
        }

        const { data: friendship, error: friendshipError } = await supabase
          .from('friends')
          .select('id')
          .or(`and(user_id.eq.${userId},friend_id.eq.${receiverId}),and(user_id.eq.${receiverId},friend_id.eq.${userId})`)
          .eq('status', 'accepted')
          .limit(1);

        if (friendshipError || !friendship?.length) {
          return acknowledge({ error: 'You can only message an accepted friend' });
        }

        // Save message to database
        const { data: message, error } = await supabase
          .from('messages')
          .insert([{
            sender_id: userId,
            receiver_id: receiverId,
            content: content.trim()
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
          return acknowledge({ error: 'Failed to send message' });
        }

        // Send to receiver if online
        const receiverSocketId = await onlineUsers.getSocketId(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('message:new', message);
        }

        acknowledge({ success: true, message });
      } catch (error) {
        console.error('Message send error:', error);
        acknowledge({ error: 'Failed to send message' });
      }
    });

    // Typing indicator
    socket.on('message:typing', async (data) => {
      try {
        const { receiverId, isTyping } = data;
        const receiverSocketId = await onlineUsers.getSocketId(receiverId);
        
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('message:typing', {
            from: userId,
            isTyping
          });
        }
      } catch (error) {
        console.error('Typing indicator error:', error);
      }
    });

    // === Friend Events ===

    // Friend request sent
    socket.on('friend:request', async (data) => {
      try {
        const { friendId } = data;
        const friendSocketId = await onlineUsers.getSocketId(friendId);
        
        if (friendSocketId) {
          const { data: requester } = await supabase
            .from('users')
            .select('id, username, profile_image_url')
            .eq('id', userId)
            .single();

          io.to(friendSocketId).emit('friend:request-received', {
            from: requester
          });
        }
      } catch (error) {
        console.error('Friend request error:', error);
      }
    });

    // === Disconnect ===

    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${userId} (${socket.id})`);

      // Remove from online users
      await onlineUsers.setOffline(userId, socket.id);

      // Update database online status
      const currentSocketId = await onlineUsers.getSocketId(userId);
      if (!currentSocketId) {
        await supabase
          .from('users')
          .update({ 
            is_online: false,
            last_seen: new Date().toISOString()
          })
          .eq('id', userId);
      }

      // Notify friends of offline status
      if (!currentSocketId) {
        const { data: friends } = await supabase
          .from('friends')
          .select('friend_id')
          .eq('user_id', userId)
          .eq('status', 'accepted');

        if (friends) {
          for (const friend of friends) {
            const friendSocketId = await onlineUsers.getSocketId(friend.friend_id);
            if (friendSocketId) {
              io.to(friendSocketId).emit('friend:offline', { userId });
            }
          }
        }

        const calls = await activeCalls.getAllCalls();
        for (const call of calls) {
          if (call.participants?.includes(userId)) {
            io.to(`call:${call.callId}`).emit('call:ended', { callId: call.callId });
            await activeCalls.removeCall(call.callId);
          }
        }
      }

      if (socket.pendingMatchId) {
        await cancelPendingMatch(socket.pendingMatchId, { leavingSocket: socket });
      }

      // Leave matching queue if in one
      if (socket.matchingRoom) {
        if (socket.matchTimeout) clearTimeout(socket.matchTimeout);
        socket.to(socket.matchingRoom).emit('matching:user-left', { userId });
        socket.leave(socket.matchingRoom);
        socket.matchingRoom = null;
        socket.matchingData = null;
      }
    });
  });

  return io;
};

// Helper function to find a match in the queue
async function findMatch(socket, preferredUserId = null) {
  try {
    // Get all sockets in matching room
    const room = socket.server.of('/').adapter.rooms.get('matching-queue');
    
    if (!room || room.size < 2) {
      return null; // Not enough people
    }
    
    const socketIds = Array.from(room);
    const currentSocketId = socket.id;
    
    // Try to find preferred match first
    if (preferredUserId) {
      for (const sid of socketIds) {
        if (sid === currentSocketId) continue;
        
        const otherSocket = socket.server.of('/').sockets.get(sid);
        if (
          otherSocket?.matchingData?.userId !== socket.userId &&
          otherSocket?.matchingData?.userId === preferredUserId &&
          !(await hasSkippedEither(socket, otherSocket))
        ) {
          return otherSocket;
        }
      }
    }
    
    // Find any available match
    for (const sid of socketIds) {
      if (sid === currentSocketId) continue;
      
      const otherSocket = socket.server.of('/').sockets.get(sid);
      if (
        otherSocket?.matchingData &&
        otherSocket.matchingData.userId !== socket.userId &&
        !otherSocket.pendingMatchId &&
        !(await hasSkippedEither(socket, otherSocket))
      ) {
        return otherSocket;
      }
    }
    
    return null;
  } catch (error) {
    console.error('Find match error:', error);
    return null;
  }
}

// Helper function to handle a successful match
async function handleMatch(socket1, socket2) {
  try {
    const match1 = socket1.matchingData;
    const match2 = socket2.matchingData;
    if (!match1 || !match2 || match1.userId === match2.userId) return;

    const proposalId = randomUUID();
    const deadlineAt = Date.now() + MATCH_DECISION_WINDOW_MS;
    for (const socket of [socket1, socket2]) {
      if (socket.matchTimeout) clearTimeout(socket.matchTimeout);
      socket.matchTimeout = null;
    }

    socket1.leave('matching-queue');
    socket2.leave('matching-queue');
    socket1.matchingRoom = null;
    socket2.matchingRoom = null;

    const proposal = {
      proposalId,
      sockets: [socket1, socket2],
      acceptedUserIds: new Set(),
      deadlineAt,
      timer: null,
      resolving: false
    };
    pendingMatches.set(proposalId, proposal);
    socket1.pendingMatchId = proposalId;
    socket2.pendingMatchId = proposalId;
    proposal.timer = setTimeout(() => {
      confirmMatch(proposalId).catch((error) => {
        console.error('Match proposal timeout error:', error);
      });
    }, MATCH_DECISION_WINDOW_MS);

    socket1.emit('matching:proposal', {
      proposalId,
      expiresAt: deadlineAt,
      matchedUser: match2.profileData
    });
    socket2.emit('matching:proposal', {
      proposalId,
      expiresAt: deadlineAt,
      matchedUser: match1.profileData
    });
    global.io.to('matching-queue').emit('matching:queue-update', {
      queueSize: await getQueueSize()
    });

    console.log(`Match proposal: ${match1.userId} <-> ${match2.userId}`);
  } catch (error) {
    console.error('Handle match error:', error);
    for (const socket of [socket1, socket2]) {
      if (socket.matchTimeout) clearTimeout(socket.matchTimeout);
      if (socket.matchingRoom) socket.leave(socket.matchingRoom);
      socket.matchingRoom = null;
      socket.matchingData = null;
      socket.matchTimeout = null;
    }
    socket1.emit('matching:error', { error: 'Unable to start the call' });
    socket2.emit('matching:error', { error: 'Unable to start the call' });
  }
}

function setMatchingTimeout(socket) {
  if (socket.matchTimeout) clearTimeout(socket.matchTimeout);
  socket.matchTimeout = setTimeout(async () => {
    if (!socket.matchingRoom) return;
    socket.emit('matching:timeout');
    socket.leave(socket.matchingRoom);
    socket.matchingRoom = null;
    socket.matchingData = null;
    socket.matchTimeout = null;
    socket.to('matching-queue').emit('matching:queue-update', {
      queueSize: await getQueueSize()
    });
  }, 30000);
}

async function hasSkippedEither(socket1, socket2) {
  const user1Id = socket1.matchingData?.userId;
  const user2Id = socket2.matchingData?.userId;
  if (!user1Id || !user2Id) return false;

  const now = Date.now();
  for (const [socket, peerUserId] of [[socket1, user2Id], [socket2, user1Id]]) {
    const expiresAt = socket.skipCooldowns?.get(peerUserId);
    if (expiresAt > now) return true;
    if (expiresAt) socket.skipCooldowns.delete(peerUserId);
  }

  const [user1Skipped, user2Skipped] = await Promise.all([
    skipCooldown.isInCooldown(user1Id, user2Id),
    skipCooldown.isInCooldown(user2Id, user1Id)
  ]);
  return user1Skipped || user2Skipped;
}

async function applyPairSkipCooldownToUsers(userIds, sockets) {
  let cooldownMinutes = 3;

  try {
    const onlineUserIds = await onlineUsers.getAllOnline();
    const pairUserIds = new Set(userIds);
    if (onlineUserIds.some((onlineUserId) => !pairUserIds.has(onlineUserId))) {
      cooldownMinutes = 10;
    }
  } catch (error) {
    console.error('Unable to count online users for skip cooldown; using 3 minutes:', error);
  }

  const expiresAt = Date.now() + cooldownMinutes * 60 * 1000;
  for (const socket of sockets) {
    const peerUserId = userIds.find((id) => id !== socket.userId);
    if (!peerUserId) continue;
    if (!(socket.skipCooldowns instanceof Map)) socket.skipCooldowns = new Map();
    for (const [id, expiry] of socket.skipCooldowns) {
      if (expiry <= Date.now()) socket.skipCooldowns.delete(id);
    }
    socket.skipCooldowns.set(peerUserId, expiresAt);
  }

  try {
    await skipCooldown.addPairSkip(userIds[0], userIds[1], cooldownMinutes * 60);
  } catch (error) {
    console.error('Unable to persist skip cooldown in Redis; keeping it for this connection:', error);
  }

  return cooldownMinutes;
}

async function applyPairSkipCooldown(socket1, socket2) {
  return applyPairSkipCooldownToUsers([socket1.userId, socket2.userId], [socket1, socket2]);
}

async function confirmMatch(proposalId) {
  const proposal = pendingMatches.get(proposalId);
  if (!proposal || proposal.resolving) return;

  proposal.resolving = true;
  const [socket1, socket2] = proposal.sockets;
  if (!socket1.connected || !socket2.connected) {
    proposal.resolving = false;
    await cancelPendingMatch(proposalId, {
      leavingSocket: socket1.connected ? socket2 : socket1
    });
    return;
  }

  const match1 = socket1.matchingData;
  const match2 = socket2.matchingData;
  if (!match1 || !match2) {
    proposal.resolving = false;
    await cancelPendingMatch(proposalId, { leavingSocket: !match1 ? socket1 : socket2 });
    return;
  }

  const callId = randomUUID();
  const initiatorId = match1.joinedAt < match2.joinedAt
    ? match1.userId
    : match2.userId;

  try {
    await activeCalls.setCall(callId, {
      callId,
      participants: [match1.userId, match2.userId],
      profiles: {
        [match1.userId]: match1.profileData,
        [match2.userId]: match2.profileData
      },
      initiatorId,
      readyUserIds: [],
      status: 'waiting',
      type: 'random',
      startedAt: Date.now()
    });

    if (pendingMatches.get(proposalId) !== proposal) {
      await activeCalls.removeCall(callId);
      return;
    }

    clearTimeout(proposal.timer);
    pendingMatches.delete(proposalId);
    for (const socket of [socket1, socket2]) {
      socket.pendingMatchId = null;
      socket.matchingData = null;
      socket.matchingRoom = null;
      socket.matchTimeout = null;
    }

    socket1.emit('matching:confirmed', {
      callId,
      initiatorId,
      matchedUser: match2.profileData
    });
    socket2.emit('matching:confirmed', {
      callId,
      initiatorId,
      matchedUser: match1.profileData
    });
    global.io.to('matching-queue').emit('matching:queue-update', {
      queueSize: await getQueueSize()
    });
    console.log(`Match confirmed: ${match1.userId} <-> ${match2.userId}`);
  } catch (error) {
    console.error('Confirm match error:', error);
    try {
      await activeCalls.removeCall(callId);
    } catch (cleanupError) {
      console.error('Failed to clean up an incomplete call:', cleanupError);
    }
    clearTimeout(proposal.timer);
    pendingMatches.delete(proposalId);
    for (const socket of [socket1, socket2]) {
      socket.pendingMatchId = null;
      socket.matchingData = null;
      socket.matchingRoom = null;
      socket.matchTimeout = null;
      socket.emit('matching:error', { error: 'Unable to start the call' });
    }
  }
}

async function cancelPendingMatch(proposalId, { skippedBy = null, leavingSocket = null } = {}) {
  const proposal = pendingMatches.get(proposalId);
  if (!proposal || proposal.resolving) return;

  pendingMatches.delete(proposalId);
  clearTimeout(proposal.timer);
  const [socket1, socket2] = proposal.sockets;

  const cooldownMinutes = skippedBy || leavingSocket
    ? await applyPairSkipCooldown(socket1, socket2)
    : null;

  const requeuedSockets = [];
  for (const socket of [socket1, socket2]) {
    if (socket.matchTimeout) clearTimeout(socket.matchTimeout);
    socket.matchTimeout = null;
    socket.pendingMatchId = null;

    if (socket === leavingSocket || !socket.connected || !socket.matchingData) {
      socket.matchingData = null;
      socket.matchingRoom = null;
      continue;
    }

    socket.matchingRoom = 'matching-queue';
    socket.join(socket.matchingRoom);
    setMatchingTimeout(socket);
    socket.emit('matching:skipped', {
      reason: skippedBy
        ? (socket === skippedBy ? 'you-skipped' : 'partner-skipped')
        : 'partner-left',
      cooldownMinutes
    });
    requeuedSockets.push(socket);
  }

  global.io.to('matching-queue').emit('matching:queue-update', {
    queueSize: await getQueueSize()
  });

  for (const socket of requeuedSockets) {
    if (!socket.matchingRoom) continue;
    const match = await findMatch(socket);
    if (match) await handleMatch(socket, match);
  }

  global.io.to('matching-queue').emit('matching:queue-update', {
    queueSize: await getQueueSize()
  });
}

// Helper function to get queue size
async function getQueueSize() {
  try {
    const io = global.io; // Assuming io is globally accessible
    const room = io.of('/').adapter.rooms.get('matching-queue');
    return room ? room.size : 0;
  } catch (error) {
    return 0;
  }
}

// Create the friendship after a call participant accepts the request.
async function autoFriend(user1Id, user2Id, callId) {
  try {
    const { data: existing, error: existingError } = await supabase
      .from('friends')
      .select('id, status')
      .or(`and(user_id.eq.${user1Id},friend_id.eq.${user2Id}),and(user_id.eq.${user2Id},friend_id.eq.${user1Id})`)
      .limit(2);

    if (existingError) throw existingError;
    if (existing?.some((friendship) => friendship.status === 'blocked')) {
      return false;
    }

    if (existing?.length === 2 && existing.every((friendship) => friendship.status === 'accepted')) {
      return true;
    }

    const { error } = await supabase
      .from('friends')
      .upsert([
        {
          user_id: user1Id,
          friend_id: user2Id,
          status: 'accepted'
        },
        {
          user_id: user2Id,
          friend_id: user1Id,
          status: 'accepted'
        }
      ], { onConflict: 'user_id,friend_id' });

    if (error) throw error;

    console.log(`Auto-friended: ${user1Id} and ${user2Id} from call ${callId}`);
    return true;
  } catch (error) {
    console.error('Auto-friend error:', error);
    return false;
  }
}
