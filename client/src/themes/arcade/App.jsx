import { lazy, Suspense } from 'react';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../../contexts/AuthContext.jsx';
import ProtectedRoute from '../../components/common/ProtectedRoute.jsx';
import Landing from './pages/Landing.jsx';
import Join from './pages/Join.jsx';
import Quizzes from './pages/host/Quizzes.jsx';
import GameHistory from './pages/host/GameHistory.jsx';
import Library from './pages/Library.jsx';
import Admin from './pages/Admin.jsx';
import NotFound from '../../pages/NotFound.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import ArcadeBackdrop from './components/common/ArcadeBackdrop.jsx';

const QuizBuilder = lazy(() => import('./pages/host/QuizBuilder.jsx'));
const Report = lazy(() => import('./pages/host/Report.jsx'));
const Play = lazy(() => import('./pages/Play.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const HostGame = lazy(() => import('./pages/host/HostGame.jsx'));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#242538',
              color: '#fff',
              border: '1px solid #636890'
            }
          }}
        />
        <Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner label="Loading page…" /></div>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route element={<div className="paper-workspace arcade-background-root"><ArcadeBackdrop /><Outlet /></div>}>
          <Route path="/join/:pin" element={<Join />} />
          <Route path="/play" element={<Play />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/host/quizzes"
            element={
              <ProtectedRoute role="HOST">
                <Quizzes />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/quizzes/new"
            element={
              <ProtectedRoute role="HOST">
                <QuizBuilder />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/quizzes/:id/edit"
            element={
              <ProtectedRoute role="HOST">
                <QuizBuilder />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/game/:gameId"
            element={
              <ProtectedRoute role="HOST">
                <HostGame />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/games"
            element={
              <ProtectedRoute role="HOST">
                <GameHistory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/reports/:gameId"
            element={
              <ProtectedRoute role="HOST">
                <Report />
              </ProtectedRoute>
            }
          />
          <Route
            path="/library"
            element={
              <ProtectedRoute role="HOST">
                <Library />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute role="ADMIN">
                <Admin />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
