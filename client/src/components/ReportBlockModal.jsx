import React, { useState } from 'react';
import { ShieldAlert, Ban, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';

const REASONS = [
  { value: 'SPAM', label: 'Spam or unsolicited promotion' },
  { value: 'HARASSMENT', label: 'Harassment or disrespectful conduct' },
  { value: 'FAKE_PROFILE', label: 'Fake or misleading profile' },
  { value: 'INAPPROPRIATE_CONTENT', label: 'Inappropriate content' },
  { value: 'OTHER', label: 'Other safety concern' },
];

export default function ReportBlockModal({ open, onClose, targetUser, eventId, onBlocked }) {
  const [reason, setReason] = useState('SPAM');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();

  if (!open || !targetUser) return null;

  const handleReport = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/reports', {
        method: 'POST',
        body: {
          against: targetUser.id || targetUser._id,
          eventId,
          reason,
          details,
        },
      });
      showToast('Report submitted to moderators.', 'success');
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBlock = async () => {
    setSubmitting(true);
    try {
      await apiRequest('/blocks', {
        method: 'POST',
        body: { userId: targetUser.id || targetUser._id },
      });
      showToast(`${targetUser.name} has been blocked.`, 'info');
      onBlocked?.();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-rose-600 font-bold">
            <ShieldAlert className="w-5 h-5" />
            <span>Safety &amp; Moderation</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <p className="text-sm text-slate-600 mb-4">
          Taking action on <span className="font-semibold text-slate-900">{targetUser.name}</span>.
          Blocking immediately hides them from your deck and closes shared chats.
        </p>

        <form onSubmit={handleReport} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Report Reason
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              {REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Additional Details (optional)
            </label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide context for the Admin moderation team..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              Submit Report
            </button>
            <button
              type="button"
              onClick={handleBlock}
              disabled={submitting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Ban className="w-4 h-4" />
              Block User
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
