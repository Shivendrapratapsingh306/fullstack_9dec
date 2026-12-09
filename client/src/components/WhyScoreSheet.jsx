import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, CheckCircle2 } from 'lucide-react';

const BARS = [
  { key: 'complementarity', label: 'Skill & Role Complementarity', max: 40, color: 'bg-coral-500' },
  { key: 'interests', label: 'Shared Hackathon Interests', max: 20, color: 'bg-indigo-600' },
  { key: 'availability', label: 'Schedule & Slot Overlap', max: 20, color: 'bg-emerald-500' },
  { key: 'experience', label: 'Experience Balance', max: 10, color: 'bg-amber-500' },
  { key: 'proximity', label: 'College / City Proximity', max: 10, color: 'bg-sky-500' },
];

export default function WhyScoreSheet({ open, onClose, candidate }) {
  const why = candidate?.why || {};

  return (
    <AnimatePresence>
      {open && candidate && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
          />
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="relative z-10 w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-100"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">
                    Why {candidate.name}?
                  </h3>
                  <p className="text-xs text-slate-500">
                    Explainable Compatibility Score: <span className="font-bold text-indigo-600">{candidate.score}/100</span>
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
                aria-label="Close compatibility breakdown"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Key Reasons */}
            <div className="space-y-2 mb-5">
              {(why.reasons || []).map((reason, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 text-sm text-slate-700 bg-slate-50 rounded-xl px-3 py-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{reason}</span>
                </div>
              ))}
            </div>

            {/* Score Bars */}
            <div className="space-y-3">
              {BARS.map((bar) => {
                const val = Number(why[bar.key] || 0);
                const pct = Math.min(100, Math.round((val / bar.max) * 100));
                return (
                  <div key={bar.key}>
                    <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                      <span>{bar.label}</span>
                      <span className="font-bold text-slate-900">
                        {val} / {bar.max}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${bar.color} rounded-full transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
