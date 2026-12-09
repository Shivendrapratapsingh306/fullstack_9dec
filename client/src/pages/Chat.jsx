import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Send,
  Users,
  Github,
  Linkedin,
  Globe,
  ShieldAlert,
  ArrowLeft,
  UserPlus,
  X,
} from 'lucide-react';
import { apiRequest, ROLES } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import ChatBubble from '../components/ChatBubble';
import ReportBlockModal from '../components/ReportBlockModal';

export default function Chat() {
  const { matchId } = useParams();
  const { user } = useAuth();
  const { socket } = useSocket();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [peerTyping, setPeerTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState('BACKEND');
  const [teamName, setTeamName] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [peekOpen, setPeekOpen] = useState(false);

  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);

  const loadChat = async () => {
    setLoading(true);
    try {
      const [d, m] = await Promise.all([
        apiRequest(`/matches/${matchId}`),
        apiRequest(`/matches/${matchId}/messages?limit=50`),
      ]);
      setDetail(d);
      setMessages(m.items || []);
      if (d?.peer?.roles?.[0]) setInviteRole(d.peer.roles[0]);
    } catch (err) {
      showToast(err.message, 'error');
      navigate('/matches');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChat();
  }, [matchId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, peerTyping]);

  // Socket room & real-time events
  useEffect(() => {
    if (!socket || !matchId) return undefined;
    socket.emit('match:join', { matchId });

    const onMessage = (msg) => {
      if (String(msg.matchId) !== String(matchId)) return;
      setMessages((prev) => {
        if (prev.some((p) => p._id === msg._id || (msg.clientId && p.clientId === msg.clientId))) {
          return prev.map((p) =>
            msg.clientId && p.clientId === msg.clientId ? msg : p
          );
        }
        return [...prev, msg];
      });
      if (String(msg.from) !== String(user?._id)) {
        socket.emit('chat:read', { matchId, upToMessageId: msg._id });
      }
    };

    const onTyping = (payload) => {
      if (String(payload.matchId) === String(matchId) && String(payload.userId) !== String(user?._id)) {
        setPeerTyping(Boolean(payload.isTyping));
      }
    };

    const onRead = (payload) => {
      if (String(payload.matchId) !== String(matchId)) return;
      setMessages((prev) =>
        prev.map((m) =>
          (m.readBy || []).includes(payload.userId)
            ? m
            : { ...m, readBy: [...(m.readBy || []), payload.userId] }
        )
      );
    };

    socket.on('chat:message', onMessage);
    socket.on('chat:typing', onTyping);
    socket.on('chat:read', onRead);

    return () => {
      socket.emit('match:leave', { matchId });
      socket.off('chat:message', onMessage);
      socket.off('chat:typing', onTyping);
      socket.off('chat:read', onRead);
    };
  }, [socket, matchId, user?._id]);

  const handleTyping = (val) => {
    setText(val);
    if (!socket) return;
    socket.emit('chat:typing', { matchId, isTyping: true });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit('chat:typing', { matchId, isTyping: false });
    }, 1200);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    const clientId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setText('');
    if (socket) socket.emit('chat:typing', { matchId, isTyping: false });

    const optimistic = {
      _id: clientId,
      matchId,
      from: String(user._id),
      text: trimmed,
      clientId,
      readBy: [String(user._id)],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      if (socket?.connected) {
        socket.emit('chat:message', { matchId, text: trimmed, clientId }, (ack) => {
          if (ack?.ok && ack.message) {
            setMessages((prev) => prev.map((m) => (m.clientId === clientId ? ack.message : m)));
          } else if (ack && !ack.ok) {
            setMessages((prev) => prev.filter((m) => m.clientId !== clientId));
            showToast(ack.error || 'Message rejected', 'error');
          }
        });
      } else {
        const res = await apiRequest(`/matches/${matchId}/messages`, {
          method: 'POST',
          body: { text: trimmed, clientId },
        });
        setMessages((prev) => prev.map((m) => (m.clientId === clientId ? res.message : m)));
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.clientId !== clientId));
      showToast(err.message, 'error');
    }
  };

  const handleInviteOrCreateTeam = async (e) => {
    e.preventDefault();
    try {
      let targetTeamId = detail?.myTeam?._id;
      if (!targetTeamId) {
        const created = await apiRequest('/teams', {
          method: 'POST',
          body: {
            eventId: detail.event._id,
            name: teamName.trim() || `${user.name.split(' ')[0]}'s Squad`,
            openRoles: [inviteRole],
          },
        });
        targetTeamId = created._id;
      }

      await apiRequest(`/teams/${targetTeamId}/invites`, {
        method: 'POST',
        body: { userId: detail.peer._id, role: inviteRole },
      });
      showToast(`Invited ${detail.peer.name} to team as ${inviteRole}!`, 'success');
      setInviteOpen(false);
      loadChat();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading || !detail) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        Loading chat...
      </div>
    );
  }

  const { peer, event, myTeam, peerInTeam } = detail;
  const isCaptain = !myTeam || String(myTeam.captainId) === String(user?._id);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="grid lg:grid-cols-12 gap-5 h-[calc(100vh-8.5rem)] min-h-[500px]">
        {/* Chat Thread */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-white">
            <div className="flex items-center gap-3 min-w-0">
              <Link to="/matches" className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <Avatar name={peer.name} photoUrl={peer.photoUrl} size="sm" />
              <div className="min-w-0">
                <button
                  onClick={() => setPeekOpen((o) => !o)}
                  className="font-bold text-sm text-slate-900 hover:text-indigo-600 truncate block text-left"
                >
                  {peer.name}
                </button>
                <p className="text-[11px] text-slate-500 truncate">
                  {peerTyping ? (
                    <span className="text-emerald-600 font-semibold">typing...</span>
                  ) : (
                    event?.name
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!peerInTeam && isCaptain && (
                <button
                  onClick={() => setInviteOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Invite to Team</span>
                </button>
              )}
              {myTeam && (
                <Link
                  to={`/teams/${myTeam._id}`}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-1"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{myTeam.name}</span>
                </Link>
              )}
              <button
                onClick={() => setReportOpen(true)}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                title="Report / Block"
              >
                <ShieldAlert className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFAFB]">
            {messages.length === 0 ? (
              <div className="text-center py-12 text-xs text-slate-400">
                You matched for <strong>{event?.name}</strong>! Break the ice and ask about their stack.
              </div>
            ) : (
              messages.map((msg) => (
                <ChatBubble
                  key={msg._id || msg.clientId}
                  message={msg}
                  isMine={String(msg.from) === String(user._id)}
                  peerId={String(peer._id)}
                />
              ))
            )}
            {peerTyping && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2 text-xs text-slate-500 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" />
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0.15s]" />
                  <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0.3s]" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSend} className="p-3 border-t border-slate-100 bg-white flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => handleTyping(e.target.value)}
              placeholder="Write a message... (direct links ok, no URL shorteners)"
              className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="px-4 py-2.5 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white font-bold disabled:opacity-40 flex items-center gap-1"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Profile Peek Sidebar */}
        <div
          className={`lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-5 shadow-xs overflow-y-auto space-y-4 ${
            peekOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center gap-3">
            <Avatar name={peer.name} photoUrl={peer.photoUrl} size="lg" />
            <div>
              <Link to={`/u/${peer.username}`} className="font-bold text-slate-900 hover:text-indigo-600">
                {peer.name}
              </Link>
              <p className="text-xs text-slate-500">@{peer.username}</p>
            </div>
          </div>

          <p className="text-xs text-slate-600">{peer.headline}</p>

          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400 mb-1.5">Roles</p>
            <div className="flex flex-wrap gap-1.5">
              {(peer.roles || []).map((r) => (
                <span key={r} className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">
                  {r}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400 mb-1.5">Top Skills</p>
            <div className="space-y-1.5">
              {(peer.skills || []).slice(0, 5).map((s) => (
                <div key={s.name} className="flex justify-between text-xs bg-slate-50 px-3 py-1.5 rounded-lg">
                  <span className="font-semibold text-slate-700">{s.name}</span>
                  <span className="font-bold text-indigo-600">{s.level}/5</span>
                </div>
              ))}
            </div>
          </div>

          {/* Unlocked Contact Links */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="text-[11px] font-bold uppercase text-emerald-700">
              Unlocked Contact Links
            </p>
            {peer.links?.github && (
              <a
                href={peer.links.github}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-xs text-slate-700 hover:text-indigo-600 p-2 rounded-xl bg-slate-50"
              >
                <Github className="w-4 h-4" /> GitHub Profile
              </a>
            )}
            {peer.links?.linkedin && (
              <a
                href={peer.links.linkedin}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-xs text-slate-700 hover:text-indigo-600 p-2 rounded-xl bg-slate-50"
              >
                <Linkedin className="w-4 h-4" /> LinkedIn Profile
              </a>
            )}
            {peer.links?.portfolio && (
              <a
                href={peer.links.portfolio}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-xs text-slate-700 hover:text-indigo-600 p-2 rounded-xl bg-slate-50"
              >
                <Globe className="w-4 h-4" /> Portfolio
              </a>
            )}
            {!peer.links?.github && !peer.links?.linkedin && !peer.links?.portfolio && (
              <p className="text-xs text-slate-400">No external links added by builder.</p>
            )}
          </div>
        </div>
      </div>

      {/* Invite to Team Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-extrabold text-lg">
                Invite {peer.name} to Team
              </h3>
              <button onClick={() => setInviteOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleInviteOrCreateTeam} className="space-y-4">
              {!myTeam && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    New Team Name
                  </label>
                  <input
                    required
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="ChaiOps"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Assigned Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700"
              >
                {myTeam ? `Send Invite (${myTeam.name})` : 'Create Team & Send Invite'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ReportBlockModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetUser={peer}
        eventId={event?._id}
        onBlocked={() => navigate('/matches')}
      />
    </div>
  );
}
