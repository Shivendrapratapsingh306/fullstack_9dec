import React from 'react';

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-8 text-center max-w-md mx-auto shadow-sm">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-lg font-bold text-slate-900 mb-1.5">{title}</h3>
      <p className="text-sm text-slate-600 mb-5">{description}</p>
      {action}
    </div>
  );
}
