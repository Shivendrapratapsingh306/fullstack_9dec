import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Onboarding from './pages/Onboarding';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Swipe from './pages/Swipe';
import Matches from './pages/Matches';
import Chat from './pages/Chat';
import TeamsHub from './pages/TeamsHub';
import TeamDetail from './pages/TeamDetail';
import PublicProfile from './pages/PublicProfile';
import OrgDashboard from './pages/OrgDashboard';
import Admin from './pages/Admin';

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <BrowserRouter>
              <div className="min-h-screen flex flex-col bg-[#FAFAFB]">
                <Navbar />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<Landing />} />
                    <Route path="/login" element={<Auth mode="login" />} />
                    <Route path="/register" element={<Auth mode="register" />} />
                    <Route path="/events" element={<Events />} />
                    <Route path="/events/:id" element={<EventDetail />} />
                    <Route path="/u/:username" element={<PublicProfile />} />

                    <Route
                      path="/onboarding"
                      element={
                        <ProtectedRoute roles={['BUILDER']}>
                          <Onboarding />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/events/:id/swipe"
                      element={
                        <ProtectedRoute roles={['BUILDER']}>
                          <Swipe />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/matches"
                      element={
                        <ProtectedRoute roles={['BUILDER']}>
                          <Matches />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/chat/:matchId"
                      element={
                        <ProtectedRoute roles={['BUILDER']}>
                          <Chat />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/teams"
                      element={
                        <ProtectedRoute roles={['BUILDER']}>
                          <TeamsHub />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/teams/:id"
                      element={
                        <ProtectedRoute roles={['BUILDER']}>
                          <TeamDetail />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/org"
                      element={
                        <ProtectedRoute roles={['ORGANISER', 'ADMIN']}>
                          <OrgDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/org/events/:id"
                      element={
                        <ProtectedRoute roles={['ORGANISER', 'ADMIN']}>
                          <OrgDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute roles={['ADMIN']}>
                          <Admin />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>
              </div>
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
