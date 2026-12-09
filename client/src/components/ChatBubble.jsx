import React from 'react';
import { Check, CheckCheck } from 'lucide-react';

export default function ChatBubble({ message, isMine, peerId }) {
  const isRead = isMine && (message.readBy || []).includes(peerId);
  const timeStr = message.createdAt
    ? new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[78%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 shadow-xs ${
          isMine
            ? 'bg-indigo-600 text-white rounded-br-sm'
            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
        }`}
      >
        <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
          {message.text}
        </p>
        <div
          className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
            isMine ? 'text-indigo-200' : 'text-slate-400'
          }`}
        >
          <span>{timeStr}</span>
          {isMine &&
            (isRead ? (
              <CheckCheck className="w-3.5 h-3.5 text-emerald-300" aria-label="Read" />
            ) : (
              <Check className="w-3.5 h-3.5" aria-label="Sent" />
            ))}
        </div>
      </div>
    </div>
  );
}
