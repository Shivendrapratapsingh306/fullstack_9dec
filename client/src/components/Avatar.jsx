import React from 'react';
import { resolveAssetUrl } from '../api/client';

const BG_PALETTE = [
  'from-rose-500 to-orange-400',
  'from-indigo-600 to-violet-500',
  'from-emerald-500 to-teal-500',
  'from-sky-500 to-indigo-500',
  'from-fuchsia-500 to-pink-500',
];

export default function Avatar({ name = 'User', photoUrl, size = 'md', className = '' }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'U';

  const colorIdx =
    name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % BG_PALETTE.length;

  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7 text-xs'
      : size === 'sm'
        ? 'w-9 h-9 text-xs'
        : size === 'lg'
          ? 'w-16 h-16 text-xl'
          : size === 'xl'
            ? 'w-24 h-24 text-2xl'
            : 'w-11 h-11 text-sm';

  if (photoUrl) {
    return (
      <img
        src={resolveAssetUrl(photoUrl)}
        alt={name}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br ${BG_PALETTE[colorIdx]} text-white font-bold flex items-center justify-center shrink-0 select-none ${className}`}
      aria-label={name}
    >
      {initials}
    </div>
  );
}
