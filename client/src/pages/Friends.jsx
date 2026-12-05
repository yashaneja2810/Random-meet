import { useEffect, useRef, useState } from 'react';
import { Search, UserPlus, Check, X, MessageCircle, Loader2 } from 'lucide-react';
import { friendsAPI, userAPI } from '../utils/api';
import { useNavigate, useSearchParams } from 'react-router-dom';

const Friends = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    ['friends', 'requests', 'search'].includes(requestedTab) ? requestedTab : 'friends'
  );
  const [friends, setFriends] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [pageError, setPageError] = useState('');
  const [searchError, setSearchError] = useState('');
  const searchRequestRef = useRef(0);
  const navigate = useNavigate();

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (['friends', 'requests', 'search'].includes(tab)) setActiveTab(tab);
  }, [searchParams]);

  const selectTab = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'friends' ? {} : { tab });
  };

  useEffect(() => {
    loadFriends();
    loadPendingRequests();
  }, []);

  const loadFriends = async () => {
    setLoading(true);
    setPageError('');
    try {
      const { data } = await friendsAPI.getFriends();
      setFriends(data.friends);
    } catch (error) {
      console.error('Failed to load friends:', error);
      setPageError('Could not load your friends. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadPendingRequests = async () => {
    try {
      const { data } = await friendsAPI.getPendingRequests();
      setPendingRequests(data.requests);
    } catch (error) {
      console.error('Failed to load requests:', error);
      setPageError('Could not load friend requests. Please try again.');
    }
  };

  const handleSearch = async (query) => {
    setSearchQuery(query);
    const requestId = ++searchRequestRef.current;
    setSearchError('');
    if (query.trim().length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);
    try {
      const { data } = await userAPI.searchUsers(query);
      if (requestId === searchRequestRef.current) setSearchResults(data.users);
    } catch (error) {
      console.error('Search failed:', error);
      if (requestId === searchRequestRef.current) {
        setSearchError('Search failed. Please try again.');
        setSearchResults([]);
      }
    } finally {
      if (requestId === searchRequestRef.current) setSearchLoading(false);
    }
  };

  const handleAcceptRequest = async (requestId) => {
    try {
      await friendsAPI.acceptRequest(requestId);
      loadFriends();
      loadPendingRequests();
    } catch (error) {
      console.error('Failed to accept request:', error);
    }
  };

  const handleRejectRequest = async (requestId) => {
    try {
      await friendsAPI.rejectRequest(requestId);
      loadPendingRequests();
    } catch (error) {
      console.error('Failed to reject request:', error);
    }
  };

  const handleSendRequest = async (userId) => {
    try {
      await friendsAPI.sendRequest(userId);
      alert('Friend request sent!');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to send request');
    }
  };

  const handleRemoveFriend = async (friendId) => {
    if (!confirm('Are you sure you want to remove this friend?')) return;
    
    try {
      await friendsAPI.removeFriend(friendId);
      loadFriends();
    } catch (error) {
      console.error('Failed to remove friend:', error);
    }
  };

  const tabs = [
    { id: 'friends', label: 'Friends', count: friends.length },
    { id: 'requests', label: 'Requests', count: pendingRequests.length },
    { id: 'search', label: 'Search' },
  ];

  return (
    <div className="page-shell max-w-6xl">
      {/* Header */}
      <div className="page-heading">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-gray-500">Your people</p>
        <h1>Connections</h1>
        <p>Keep the conversations you want to come back to.</p>
      </div>

      {pageError && (
        <div role="alert" className="mb-6 rounded-2xl border border-accent-red/30 bg-accent-red/10 p-4 text-sm text-red-200">
          {pageError}
          <button
            type="button"
            onClick={() => {
              loadFriends();
              loadPendingRequests();
            }}
            className="ml-3 font-semibold text-white underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-white/[0.08] bg-white/[0.025] p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => selectTab(tab.id)}
            className={`flex shrink-0 items-center rounded-xl px-4 py-2.5 text-sm font-medium transition ${
              activeTab === tab.id
                ? 'bg-white/[0.09] text-white shadow-inner shadow-white/[0.025]'
                : 'text-gray-500 hover:bg-white/[0.04] hover:text-gray-200'
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] ${activeTab === tab.id ? 'bg-white/10 text-gray-200' : 'bg-white/[0.05] text-gray-500'}`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Friends Tab */}
      {activeTab === 'friends' && (
        <div>
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-gray-300" />
            </div>
          ) : friends.length === 0 ? (
            <div className="card text-center py-12">
              <p className="text-gray-400 mb-4">You don't have any friends yet</p>
              <button
                onClick={() => selectTab('search')}
                className="btn btn-primary"
              >
                Find Friends
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {friends.map((friendship) => (
                <div key={friendship.id} className="card">
                  <div className="flex items-start gap-4 mb-4">
                    <div className="relative">
                      {friendship.friend.profile_image_url ? (
                        <img
                          src={friendship.friend.profile_image_url}
                          alt={friendship.friend.username}
                          className="h-16 w-16 rounded-full border border-white/10 object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-white/[0.08]">
                          <span className="text-2xl font-bold text-white">
                            {friendship.friend.username[0].toUpperCase()}
                          </span>
                        </div>
                      )}
                      {friendship.friend.is_online && (
                        <div className="status-online absolute -bottom-1 -right-1"></div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-white truncate">
                        {friendship.friend.username}
                      </h3>
                      <p className="text-sm text-gray-400 truncate">
                        {friendship.friend.bio || 'No bio'}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => navigate(`/messages/${friendship.friend_id}`)}
                      className="btn btn-primary flex-1 flex items-center justify-center gap-2 py-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Message</span>
                    </button>
                    <button
                      onClick={() => handleRemoveFriend(friendship.friend_id)}
                      className="btn btn-secondary px-4 py-2"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Requests Tab */}
      {activeTab === 'requests' && (
        <div>
          {pendingRequests.length === 0 ? (
            <div className="card text-center py-12">
              <p className="text-gray-400">No pending friend requests</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingRequests.map((request) => (
                <div key={request.id} className="card">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        {request.requester.profile_image_url ? (
                          <img
                            src={request.requester.profile_image_url}
                            alt={request.requester.username}
                            className="h-14 w-14 rounded-full border border-white/10 object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/[0.08]">
                            <span className="text-xl font-bold text-white">
                              {request.requester.username[0].toUpperCase()}
                            </span>
                          </div>
                        )}
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-white">
                          {request.requester.username}
                        </h3>
                        <p className="text-sm text-gray-400">
                          Sent you a friend request
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleAcceptRequest(request.id)}
                        className="btn btn-success flex items-center gap-2"
                      >
                        <Check className="w-4 h-4" />
                        <span>Accept</span>
                      </button>
                      <button
                        onClick={() => handleRejectRequest(request.id)}
                        className="btn btn-secondary"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search Tab */}
      {activeTab === 'search' && (
        <div>
          {/* Search Input */}
          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search users by username..."
              className="input pl-12"
            />
          </div>

          {searchError && (
            <p role="alert" className="mb-4 text-sm text-red-300">{searchError}</p>
          )}

          {/* Search Results */}
          {searchLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-gray-300" />
            </div>
          ) : !searchError && searchResults.length === 0 && searchQuery.trim().length >= 2 ? (
            <div className="card text-center py-12">
              <p className="text-gray-400">No users found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {searchResults.map((user) => (
                <div key={user.id} className="card">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        {user.profile_image_url ? (
                          <img
                            src={user.profile_image_url}
                            alt={user.username}
                            className="h-14 w-14 rounded-full border border-white/10 object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/[0.08]">
                            <span className="text-xl font-bold text-white">
                              {user.username[0].toUpperCase()}
                            </span>
                          </div>
                        )}
                        {user.is_online && (
                          <div className="status-online absolute -bottom-1 -right-1"></div>
                        )}
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-white">
                          {user.username}
                        </h3>
                        <p className="text-sm text-gray-400">
                          {user.bio || 'No bio'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleSendRequest(user.id)}
                      disabled={user.friendshipStatus !== 'none'}
                      className="btn btn-primary flex items-center gap-2 disabled:bg-dark-hover disabled:text-gray-400 disabled:shadow-none"
                    >
                      {user.friendshipStatus === 'accepted' ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <UserPlus className="w-4 h-4" />
                      )}
                      <span>
                        {user.friendshipStatus === 'accepted'
                          ? 'Friends'
                          : user.friendshipStatus === 'pending'
                            ? 'Request pending'
                            : user.friendshipStatus === 'blocked'
                              ? 'Unavailable'
                              : 'Add Friend'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Friends;
