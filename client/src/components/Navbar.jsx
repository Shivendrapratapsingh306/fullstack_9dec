import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Flame,
  Calendar,
  MessageCircle,
  Users,
  Bell,
  Shield,
  BarChart3,
  UserCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';
import Avatar from './Avatar';

export default function Navbar() {
  const { user, logout, unreadNotifications, setUnreadNotifications, pendingInvites } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!notifOpen || !user) return;
    apiRequest('/notifications?limit=8')
      .then((d) => setNotifs(d.items || []))
      .catch(() => {});
  }, [notifOpen, user]);

  const markRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setUnreadNotifications(0);
      setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // ignore
    }
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition ${
      isActive
        ? 'bg-coral-50 text-coral-600'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-coral-500 to-indigo-600 flex items-center justify-center text-white shadow-sm">
            <Flame className="w-5 h-5" />
          </div>
          <span className="font-display font-extrabold text-xl tracking-tight text-slate-900">
            Team<span className="text-coral-500">Up</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          <NavLink to="/events" className={navLinkClass}>
            <Calendar className="w-4 h-4" />
            Hackathons
          </NavLink>

          {user?.role === 'BUILDER' && (
            <>
              <NavLink to="/matches" className={navLinkClass}>
                <MessageCircle className="w-4 h-4" />
                Matches
              </NavLink>
              <NavLink to="/teams" className={navLinkClass}>
                <Users className="w-4 h-4" />
                Teams
                {pendingInvites > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded-full bg-coral-500 text-white">
                    {pendingInvites}
                  </span>
                )}
              </NavLink>
              <NavLink to="/onboarding" className={navLinkClass}>
                <UserCheck className="w-4 h-4" />
                Profile ({user.completeness || 0}%)
              </NavLink>
            </>
          )}

          {user?.role === 'ORGANISER' && (
            <NavLink to="/org" className={navLinkClass}>
              <BarChart3 className="w-4 h-4" />
              Organiser Hub
            </NavLink>
          )}

          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className={navLinkClass}>
              <Shield className="w-4 h-4" />
              Admin Console
            </NavLink>
          )}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {user ? (
            <>
              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadNotifications > 0 && (
                    <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-coral-500 ring-2 ring-white" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                      <span className="text-xs font-bold text-slate-900">Notifications</span>
                      <button
                        onClick={markRead}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto space-y-2">
                      {notifs.length === 0 ? (
                        <p className="text-xs text-slate-400 py-4 text-center">
                          No notifications yet.
                        </p>
                      ) : (
                        notifs.map((n) => (
                          <button
                            key={n._id}
                            onClick={() => {
                              setNotifOpen(false);
                              if (n.link) navigate(n.link);
                            }}
                            className={`w-full text-left p-2.5 rounded-xl text-xs transition ${
                              n.read ? 'bg-white hover:bg-slate-50' : 'bg-indigo-50/70 hover:bg-indigo-50'
                            }`}
                          >
                            <p className="font-bold text-slate-900">{n.title}</p>
                            <p className="text-slate-600 mt-0.5 line-clamp-2">{n.body}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                to={`/u/${user.username}`}
                className="hidden sm:flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full hover:bg-slate-100 transition"
              >
                <Avatar name={user.name} photoUrl={user.photoUrl} size="sm" />
                <span className="text-xs font-bold text-slate-800 max-w-[100px] truncate">
                  {user.name}
                </span>
              </Link>

              <button
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                className="hidden sm:inline-flex p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 text-sm font-bold rounded-xl bg-coral-500 hover:bg-coral-600 text-white shadow-sm"
              >
                Get Started
              </Link>
            </div>
          )}

          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 py-3 space-y-1">
          <NavLink to="/events" onClick={() => setMobileOpen(false)} className={navLinkClass}>
            Hackathons
          </NavLink>
          {user?.role === 'BUILDER' && (
            <>
              <NavLink to="/matches" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Matches
              </NavLink>
              <NavLink to="/teams" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Teams
              </NavLink>
              <NavLink to="/onboarding" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Profile ({user.completeness || 0}%)
              </NavLink>
            </>
          )}
          {user?.role === 'ORGANISER' && (
            <NavLink to="/org" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Organiser Hub
            </NavLink>
          )}
          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Admin Console
            </NavLink>
          )}
          {user && (
            <button
              onClick={async () => {
                setMobileOpen(false);
                await logout();
                navigate('/');
              }}
              className="w-full text-left px-3 py-2 text-sm font-semibold text-rose-600 rounded-xl hover:bg-rose-50"
            >
              Logout ({user.name})
            </button>
          )}
        </div>
      )}
    </header>
  );
}
