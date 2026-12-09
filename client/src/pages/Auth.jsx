import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Flame, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Auth({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    username: '',
    role: 'BUILDER',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validateClient = () => {
    const errs = {};
    if (isRegister && form.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters.';
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (form.password.length < (isRegister ? 6 : 1)) {
      errs.password = isRegister
        ? 'Password must be at least 6 characters.'
        : 'Password is required.';
    }
    if (isRegister && form.username && !/^[a-zA-Z0-9_]{3,30}$/.test(form.username)) {
      errs.username = 'Username must be 3-30 letters, numbers, or underscores.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validateClient()) return;

    setSubmitting(true);
    try {
      if (isRegister) {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          ...(form.username.trim() ? { username: form.username.trim().toLowerCase() } : {}),
        };
        const u = await register(payload);
        showToast('Account created!', 'success');
        if (u.role === 'ORGANISER') navigate('/org');
        else navigate('/onboarding');
      } else {
        const u = await login(form.email.trim(), form.password);
        showToast(`Welcome back, ${u.name}!`, 'success');
        if (u.role === 'ADMIN') navigate('/admin');
        else if (u.role === 'ORGANISER') navigate('/org');
        else if ((u.completeness || 0) < 60) navigate('/onboarding');
        else navigate('/events');
      }
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-card p-8">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-coral-500 to-indigo-600 text-white flex items-center justify-center mx-auto mb-3 shadow-md">
            <Flame className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            {isRegister ? 'Join TeamUp' : 'Welcome back'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isRegister
              ? 'Create your builder or organiser profile in 60 seconds'
              : 'Sign in to swipe teammates and manage your hackathon squad'}
          </p>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Account Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'BUILDER', label: 'Builder (Teammates)' },
                    { id: 'ORGANISER', label: 'Organiser (Host Event)' },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setForm({ ...form, role: r.id })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                        form.role === r.id
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                {form.role === 'ORGANISER' && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    Note: Organiser accounts require Admin approval before creating hackathons.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Aman Verma"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-coral-500"
                />
                {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Username (optional)
                </label>
                <input
                  type="text"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="aman_builds"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-coral-500"
                />
                {errors.username && <p className="text-xs text-rose-600 mt-1">{errors.username}</p>}
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="aman@demo.com"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-coral-500"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-coral-500"
            />
            {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-coral-500 hover:bg-coral-600 text-white font-bold text-sm shadow-sm disabled:opacity-50 transition"
          >
            {submitting
              ? 'Please wait...'
              : isRegister
                ? 'Create Account'
                : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-5">
          {isRegister ? (
            <>
              Already have an account?{' '}
              <Link to="/login" className="font-bold text-indigo-600 hover:underline">
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to TeamUp?{' '}
              <Link to="/register" className="font-bold text-indigo-600 hover:underline">
                Create account
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
