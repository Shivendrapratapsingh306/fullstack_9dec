import React from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import {
  MapPin,
  Clock,
  Sparkles,
  Users,
  ShieldAlert,
  Info,
} from 'lucide-react';
import Avatar from './Avatar';
import { AVAILABILITY_OPTIONS } from '../api/client';

const AVAIL_MAP = Object.fromEntries(AVAILABILITY_OPTIONS.map((a) => [a.id, a.short]));

export default function SwipeCard({
  card,
  isTop,
  index,
  onSwipe,
  onOpenWhy,
  onOpenReport,
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], [-16, 0, 16]);
  const likeOpacity = useTransform(x, [30, 120], [0, 1]);
  const passOpacity = useTransform(x, [-120, -30], [1, 0]);
  const superOpacity = useTransform(y, [-130, -40], [1, 0]);

  const handleDragEnd = (_event, info) => {
    if (!isTop) return;
    if (info.offset.x > 110 || info.velocity.x > 500) {
      onSwipe('LIKE');
    } else if (info.offset.x < -110 || info.velocity.x < -500) {
      onSwipe('PASS');
    } else if (info.offset.y < -110 || info.velocity.y < -500) {
      onSwipe('SUPER');
    }
  };

  const isTeam = card.type === 'TEAM';

  return (
    <motion.div
      style={{
        x: isTop ? x : 0,
        y: isTop ? y : index * 8,
        rotate: isTop ? rotate : 0,
        scale: isTop ? 1 : 1 - index * 0.035,
        zIndex: 20 - index,
      }}
      drag={isTop}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={0.85}
      onDragEnd={handleDragEnd}
      initial={{ scale: 0.94, opacity: 0 }}
      animate={{ scale: isTop ? 1 : 1 - index * 0.035, opacity: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
      className={`absolute inset-0 bg-white rounded-3xl border border-slate-200/90 shadow-card overflow-hidden flex flex-col select-none ${
        isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      }`}
    >
      {/* Dynamic LIKE / PASS / SUPER Drag Stamps */}
      {isTop && (
        <>
          <motion.div
            style={{ opacity: likeOpacity }}
            className="absolute top-6 left-6 z-30 border-4 border-emerald-500 text-emerald-500 font-black text-2xl px-3 py-1 rounded-xl -rotate-12 pointer-events-none bg-white/90"
          >
            LIKE
          </motion.div>
          <motion.div
            style={{ opacity: passOpacity }}
            className="absolute top-6 right-6 z-30 border-4 border-slate-400 text-slate-500 font-black text-2xl px-3 py-1 rounded-xl rotate-12 pointer-events-none bg-white/90"
          >
            PASS
          </motion.div>
          <motion.div
            style={{ opacity: superOpacity }}
            className="absolute bottom-28 left-1/2 -translate-x-1/2 z-30 border-4 border-indigo-600 text-indigo-600 font-black text-xl px-4 py-1 rounded-xl pointer-events-none bg-white/95"
          >
            SUPER LIKE
          </motion.div>
        </>
      )}

      {/* Card Header Gradient */}
      <div
        className={`relative px-6 pt-5 pb-4 text-white ${
          isTeam
            ? 'bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-600'
            : 'bg-gradient-to-br from-coral-500 via-rose-500 to-indigo-600'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            {isTeam ? (
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30">
                <Users className="w-7 h-7 text-white" />
              </div>
            ) : (
              <Avatar
                name={card.name}
                photoUrl={card.photoUrl}
                size="lg"
                className="ring-2 ring-white/80"
              />
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-extrabold leading-tight font-display">
                  {card.name}
                </h2>
                {isTeam && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-white/20 rounded-full">
                    Team · {card.memberCount}/{card.maxSize}
                  </span>
                )}
              </div>
              <p className="text-xs text-white/90 mt-0.5 line-clamp-2">
                {card.headline}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenWhy();
            }}
            className="shrink-0 flex flex-col items-center bg-white text-slate-900 rounded-2xl px-3 py-1.5 shadow-md hover:scale-105 transition"
            title="See compatibility breakdown"
          >
            <span className="text-lg font-black leading-none text-indigo-600">
              {card.score}%
            </span>
            <span className="text-[10px] font-bold text-slate-500 flex items-center gap-0.5 mt-0.5">
              Why? <Info className="w-2.5 h-2.5" />
            </span>
          </button>
        </div>
      </div>

      {/* Card Body — 5 Fast Decision Facts */}
      <div className="flex-1 p-5 space-y-4 overflow-y-auto no-scrollbar">
        {/* 1. Roles / Open Roles */}
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            {isTeam ? 'Recruiting Open Roles' : 'Roles & Needs'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(card.roles || []).map((r) => (
              <span
                key={r}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100"
              >
                {r}
              </span>
            ))}
            {!isTeam &&
              (card.needs || []).map((n) => (
                <span
                  key={`need-${n}`}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-coral-50 text-coral-600 border border-coral-100"
                >
                  Needs: {n}
                </span>
              ))}
          </div>
        </div>

        {/* 2. Top Skills with Level Bars (or Team Captain Info) */}
        {isTeam ? (
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Team Captain
            </p>
            <div className="flex items-center gap-2.5">
              <Avatar name={card.captain?.name} photoUrl={card.captain?.photoUrl} size="sm" />
              <div>
                <p className="text-sm font-bold text-slate-800">{card.captain?.name}</p>
                <p className="text-xs text-slate-500">@{card.captain?.username}</p>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Top Skills
            </p>
            <div className="space-y-2">
              {(card.topSkills || []).slice(0, 4).map((sk) => (
                <div key={sk.name} className="flex items-center gap-2.5">
                  <span className="text-xs font-semibold text-slate-700 w-24 truncate">
                    {sk.name}
                  </span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-coral-500 rounded-full"
                      style={{ width: `${(sk.level / 5) * 100}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-500 w-6 text-right">
                    {sk.level}/5
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. Interests */}
        {(card.interests || []).length > 0 && (
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Themes & Interests
            </p>
            <div className="flex flex-wrap gap-1.5">
              {card.interests.map((int) => (
                <span
                  key={int}
                  className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700"
                >
                  {int}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 4. Availability & Proximity */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-1">
          {(card.availability || []).length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              {card.availability.map((a) => AVAIL_MAP[a] || a).join(', ')}
            </span>
          )}
          {(card.college || card.city) && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-coral-500" />
              {[card.college, card.city].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>

        {/* 5. Top Explainable Reason Pill + 1-Tap Safety */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenWhy();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline truncate"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {card.why?.reasons?.[0] || 'Tap to inspect compatibility breakdown'}
            </span>
          </button>

          {!isTeam && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenReport();
              }}
              className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1 shrink-0"
              title="Report or Block user"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Safety</span>
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
