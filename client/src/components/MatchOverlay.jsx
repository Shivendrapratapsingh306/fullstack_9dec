import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { MessageCircle, Sparkles } from 'lucide-react';
import Avatar from './Avatar';

export default function MatchOverlay({ matchData, currentUser, onSayHi, onKeepSwiping }) {
  useEffect(() => {
    if (matchData) {
      confetti({
        particleCount: 85,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF5A5F', '#4F46E5', '#22C55E', '#F59E0B'],
      });
    }
  }, [matchData]);

  return (
    <AnimatePresence>
      {matchData && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.8, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="max-w-md w-full bg-gradient-to-b from-slate-900 to-indigo-950 border border-white/15 rounded-3xl p-8 text-center text-white shadow-2xl"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold mb-4 border border-emerald-400/30">
              <Sparkles className="w-3.5 h-3.5" />
              MUTUAL TEAMMATE MATCH
            </div>

            <h2 className="text-3xl sm:text-4xl font-black font-display bg-gradient-to-r from-emerald-400 via-teal-300 to-coral-400 bg-clip-text text-transparent mb-2">
              It&apos;s a Match!
            </h2>
            <p className="text-sm text-slate-300 mb-6">
              You and <span className="font-bold text-white">{matchData.peer?.name}</span> liked each other. Contact links & chat are now unlocked!
            </p>

            <div className="flex items-center justify-center gap-4 mb-8">
              <Avatar
                name={currentUser?.name}
                photoUrl={currentUser?.photoUrl}
                size="xl"
                className="ring-4 ring-coral-500"
              />
              <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center font-black text-white shadow-lg">
                &amp;
              </div>
              <Avatar
                name={matchData.peer?.name}
                photoUrl={matchData.peer?.photoUrl}
                size="xl"
                className="ring-4 ring-emerald-400"
              />
            </div>

            <div className="space-y-3">
              <button
                onClick={onSayHi}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-coral-500 to-rose-500 hover:opacity-95 font-bold text-white flex items-center justify-center gap-2 shadow-lg"
              >
                <MessageCircle className="w-5 h-5" />
                Say Hi &amp; Build Together
              </button>
              <button
                onClick={onKeepSwiping}
                className="w-full py-3 rounded-2xl bg-white/10 hover:bg-white/15 font-semibold text-sm text-slate-200"
              >
                Keep Swiping
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
