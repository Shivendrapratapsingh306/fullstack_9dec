import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import {
  X,
  Heart,
  Star,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, ROLES, AVAILABILITY_OPTIONS } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import SwipeCard from '../components/SwipeCard';
import WhyScoreSheet from '../components/WhyScoreSheet';
import MatchOverlay from '../components/MatchOverlay';
import ReportBlockModal from '../components/ReportBlockModal';
import { CardSkeleton } from '../components/Skeletons';

export default function Swipe() {
  const { id: eventId } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [cards, setCards] = useState([]);
  const [meta, setMeta] = useState(null);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [swiping, setSwiping] = useState(false);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    role: '',
    minSkillLevel: '',
    availability: '',
    mode: '',
    type: '',
    includeCooldown: false,
  });

  const [whyCard, setWhyCard] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [matchOverlay, setMatchOverlay] = useState(null);

  const loadDeck = useCallback(
    async (cursorParam = '', append = false) => {
      if (!append) setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (cursorParam) qs.set('cursor', cursorParam);
        if (filters.role) qs.set('role', filters.role);
        if (filters.minSkillLevel) qs.set('minSkillLevel', filters.minSkillLevel);
        if (filters.availability) qs.set('availability', filters.availability);
        if (filters.mode) qs.set('mode', filters.mode);
        if (filters.type) qs.set('type', filters.type);
        if (filters.includeCooldown) qs.set('includeCooldown', 'true');

        const data = await apiRequest(`/events/${eventId}/deck?${qs.toString()}`);
        setMeta(data.meta);
        setNextCursor(data.nextCursor);
        setCards((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    },
    [eventId, filters]
  );

  useEffect(() => {
    loadDeck();
  }, [loadDeck]);

  // Listen for real-time match notifications if peer swiped at same moment
  useEffect(() => {
    if (!socket) return undefined;
    const onMatchNew = (payload) => {
      setMatchOverlay((current) => {
        if (current && current.matchId === payload.matchId) return current;
        return { matchId: payload.matchId, peer: payload.user };
      });
    };
    socket.on('match:new', onMatchNew);
    return () => socket.off('match:new', onMatchNew);
  }, [socket]);

  const topCard = cards[0] || null;

  const handleSwipe = useCallback(
    async (action) => {
      if (!topCard || swiping) return;
      if (meta && !meta.canSwipe) {
        showToast(
          meta.deadlinePassed
            ? 'Team deadline has passed for this hackathon.'
            : 'Complete at least 60% of your profile before swiping.',
          'error'
        );
        return;
      }

      const swiped = topCard;
      setSwiping(true);
      setCards((prev) => prev.slice(1));

      try {
        const res = await apiRequest(`/events/${eventId}/swipes`, {
          method: 'POST',
          body: {
            targetType: swiped.type,
            targetId: swiped.id,
            action,
          },
        });

        if (res.matched) {
          setMatchOverlay({
            matchId: res.matchId,
            peer: res.peer || { name: swiped.name, photoUrl: swiped.photoUrl },
          });
        } else if (res.joinRequested) {
          showToast(`Join request sent to ${swiped.name}!`, 'success');
        } else if (action === 'SUPER') {
          showToast(`Super-like sent to ${swiped.name}!`, 'success');
        }

        // Prefetch next page when running low
        if (cards.length <= 4 && nextCursor) {
          loadDeck(nextCursor, true);
        }
      } catch (err) {
        // Restore card on failure
        setCards((prev) => [swiped, ...prev]);
        showToast(err.message, 'error');
      } finally {
        setSwiping(false);
      }
    },
    [topCard, swiping, meta, eventId, cards.length, nextCursor, loadDeck]
  );

  const handleUndo = useCallback(async () => {
    try {
      await apiRequest('/swipes/undo', { method: 'POST' });
      showToast('Last pass undone!', 'success');
      loadDeck();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [loadDeck]);

  // Keyboard shortcuts (← PASS, → LIKE, ↑ SUPER, Z Undo, I Why)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (whyCard || reportTarget || matchOverlay) return;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSwipe('PASS');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSwipe('LIKE');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleSwipe('SUPER');
      } else if (e.key.toLowerCase() === 'z') {
        handleUndo();
      } else if (e.key.toLowerCase() === 'i' && topCard) {
        setWhyCard(topCard);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSwipe, handleUndo, topCard, whyCard, reportTarget, matchOverlay]);

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <Link to={`/events/${eventId}`} className="text-xs font-bold text-indigo-600 hover:underline">
            ← {meta?.eventName || 'Hackathon Space'}
          </Link>
          <h1 className="font-display text-xl font-extrabold text-slate-900">
            Teammate Deck
          </h1>
        </div>
        <button
          onClick={() => setFiltersOpen((o) => !o)}
          className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
            filtersOpen
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filters
        </button>
      </div>

      {/* Incomplete Profile Gate Alert */}
      {meta && meta.completeness < 60 && (
        <div className="mb-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              Your profile is <strong>{meta.completeness}%</strong> complete. Reach 60% to unlock swiping.
            </span>
          </div>
          <Link
            to="/onboarding"
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold shrink-0"
          >
            Complete Profile
          </Link>
        </div>
      )}

      {/* Filters Panel */}
      {filtersOpen && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-4 space-y-3 shadow-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              value={filters.role}
              onChange={(e) => setFilters({ ...filters, role: e.target.value })}
              className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
            >
              <option value="">All Roles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select
              value={filters.minSkillLevel}
              onChange={(e) => setFilters({ ...filters, minSkillLevel: e.target.value })}
              className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
            >
              <option value="">Any Skill Level</option>
              <option value="3">Skill 3+</option>
              <option value="4">Skill 4+</option>
              <option value="5">Skill 5 Only</option>
            </select>
            <select
              value={filters.availability}
              onChange={(e) => setFilters({ ...filters, availability: e.target.value })}
              className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
            >
              <option value="">Any Availability</option>
              {AVAILABILITY_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.short}
                </option>
              ))}
            </select>
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
            >
              <option value="">Builders + Teams</option>
              <option value="USER">Solo Builders Only</option>
              <option value="TEAM">Recruiting Teams Only</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-slate-600">
              <input
                type="checkbox"
                checked={filters.includeCooldown}
                onChange={(e) => setFilters({ ...filters, includeCooldown: e.target.checked })}
              />
              Include passed cards older than 7 days
            </label>
            <button
              onClick={() =>
                setFilters({
                  role: '',
                  minSkillLevel: '',
                  availability: '',
                  mode: '',
                  type: '',
                  includeCooldown: false,
                })
              }
              className="text-indigo-600 font-bold hover:underline"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Card Stack */}
      <div className="relative h-[470px] sm:h-[500px] w-full">
        {loading ? (
          <CardSkeleton />
        ) : cards.length === 0 ? (
          <div className="h-full bg-white rounded-3xl border border-slate-200 p-8 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
              <Sparkles className="w-7 h-7" />
            </div>
            <h2 className="font-display text-xl font-extrabold text-slate-900 mb-1.5">
              You&apos;ve reached the end of the deck
            </h2>
            <p className="text-xs text-slate-500 max-w-xs mb-5">
              Relax your filters, check recruiting teams, or revisit cards past their 7-day cooldown.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                onClick={() =>
                  setFilters({
                    role: '',
                    minSkillLevel: '',
                    availability: '',
                    mode: '',
                    type: '',
                    includeCooldown: true,
                  })
                }
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Show Cooldown &amp; Clear Filters
              </button>
              <Link
                to="/matches"
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
              >
                Go to Matches
              </Link>
            </div>
          </div>
        ) : (
          <AnimatePresence>
            {cards
              .slice(0, 3)
              .reverse()
              .map((card, revIdx, arr) => {
                const index = arr.length - 1 - revIdx;
                return (
                  <SwipeCard
                    key={`${card.type}-${card.id}`}
                    card={card}
                    index={index}
                    isTop={index === 0}
                    onSwipe={handleSwipe}
                    onOpenWhy={() => setWhyCard(card)}
                    onOpenReport={() => setReportTarget(card)}
                  />
                );
              })}
          </AnimatePresence>
        )}
      </div>

      {/* Accessible Action Buttons + Keyboard Hint */}
      <div className="mt-5 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={handleUndo}
          className="w-12 h-12 rounded-full bg-white border border-slate-200 text-amber-500 shadow-sm hover:scale-105 transition flex items-center justify-center"
          title="Undo last PASS (Z) · 1/day"
          aria-label="Undo last pass"
        >
          <RotateCcw className="w-5 h-5" />
        </button>

        <button
          type="button"
          disabled={!topCard || swiping}
          onClick={() => handleSwipe('PASS')}
          className="w-16 h-16 rounded-full bg-white border-2 border-slate-200 text-slate-500 shadow-md hover:border-slate-400 hover:scale-105 transition flex items-center justify-center disabled:opacity-40"
          title="Pass (Left Arrow)"
          aria-label="Pass"
        >
          <X className="w-8 h-8" />
        </button>

        <button
          type="button"
          disabled={!topCard || swiping}
          onClick={() => handleSwipe('SUPER')}
          className="w-12 h-12 rounded-full bg-white border-2 border-indigo-200 text-indigo-600 shadow-sm hover:border-indigo-500 hover:scale-105 transition flex items-center justify-center disabled:opacity-40"
          title="Super Like (Up Arrow)"
          aria-label="Super Like"
        >
          <Star className="w-5 h-5 fill-current" />
        </button>

        <button
          type="button"
          disabled={!topCard || swiping}
          onClick={() => handleSwipe('LIKE')}
          className="w-16 h-16 rounded-full bg-coral-500 hover:bg-coral-600 text-white shadow-lg hover:scale-105 transition flex items-center justify-center disabled:opacity-40"
          title="Like (Right Arrow)"
          aria-label="Like"
        >
          <Heart className="w-8 h-8 fill-current" />
        </button>
      </div>

      <p className="text-center text-[11px] text-slate-400 mt-3">
        Shortcuts: <kbd className="px-1.5 py-0.5 bg-slate-100 rounded">←</kbd> Pass ·{' '}
        <kbd className="px-1.5 py-0.5 bg-slate-100 rounded">→</kbd> Like ·{' '}
        <kbd className="px-1.5 py-0.5 bg-slate-100 rounded">↑</kbd> Super ·{' '}
        <kbd className="px-1.5 py-0.5 bg-slate-100 rounded">I</kbd> Why? ·{' '}
        <kbd className="px-1.5 py-0.5 bg-slate-100 rounded">Z</kbd> Undo
      </p>

      <WhyScoreSheet open={Boolean(whyCard)} onClose={() => setWhyCard(null)} candidate={whyCard} />

      <ReportBlockModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetUser={reportTarget}
        eventId={eventId}
        onBlocked={() => {
          setCards((prev) => prev.filter((c) => c.id !== reportTarget?.id));
        }}
      />

      <MatchOverlay
        matchData={matchOverlay}
        currentUser={user}
        onSayHi={() => {
          const mid = matchOverlay?.matchId;
          setMatchOverlay(null);
          if (mid) navigate(`/chat/${mid}`);
        }}
        onKeepSwiping={() => setMatchOverlay(null)}
      />
    </div>
  );
}
