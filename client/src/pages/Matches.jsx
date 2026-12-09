import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Search, Flame, Star, ExternalLink } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import { ListSkeleton } from '../components/Skeletons';

export default function Matches() {
  const { showToast } = useToast();
  const { socket } = useSocket();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/matches?search=${encodeURIComponent(search)}&limit=30`);
      setMatches(data.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => load();
    socket.on('match:new', refresh);
    socket.on('chat:message', refresh);
    return () => {
      socket.off('match:new', refresh);
      socket.off('chat:message', refresh);
    };
  }, [socket]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Matches &amp; Chats
          </h1>
          <p className="text-sm text-slate-500">
            Mutual right-swipes unlock real-time messaging and GitHub/LinkedIn links.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search matches..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />
        </div>
      </div>

      {loading ? (
        <ListSkeleton rows={4} />
      ) : matches.length === 0 ? (
        <EmptyState
          icon={Flame}
          title="No matches yet"
          description="Join a hackathon space and swipe through ranked builders to unlock your first match."
          action={
            <Link
              to="/events"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-coral-500 text-white text-sm font-bold hover:bg-coral-600"
            >
              Browse Hackathon Decks
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {matches.map((m) => (
            <Link
              key={m._id}
              to={`/chat/${m._id}`}
              className="block bg-white rounded-2xl border border-slate-200 p-4 hover:border-indigo-300 hover:shadow-sm transition"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar name={m.peer?.name} photoUrl={m.peer?.photoUrl} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 truncate">{m.peer?.name}</h3>
                      {m.isSuper && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 text-[10px] font-bold">
                          <Star className="w-3 h-3 fill-current" /> Super
                        </span>
                      )}
                      {m.event?.name && (
                        <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                          {m.event.name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {m.lastMessagePreview || m.peer?.headline || 'Say hi and introduce your idea!'}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      {(m.peer?.roles || []).map((r) => (
                        <span
                          key={r}
                          className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-bold"
                        >
                          {r}
                        </span>
                      ))}
                      {m.peer?.links?.github && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                          <ExternalLink className="w-3 h-3" /> Links unlocked
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {m.unreadCount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-coral-500 text-white text-xs font-bold">
                      {m.unreadCount}
                    </span>
                  )}
                  <MessageCircle className="w-5 h-5 text-indigo-600" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
