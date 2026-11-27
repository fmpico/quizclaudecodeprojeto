import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from '../components/Layout';
import Home from './Home';
import Quiz from './Quiz';
import Result from './Result';

const Review = lazy(() => import('./Review'));
const Leaderboard = lazy(() => import('./Leaderboard'));

const loading = <p className="pt-4">Carregando…</p>;

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="quiz" element={<Quiz />} />
        <Route path="resultado" element={<Result />} />
        <Route
          path="revisao"
          element={
            <Suspense fallback={loading}>
              <Review />
            </Suspense>
          }
        />
        <Route
          path="ranking"
          element={
            <Suspense fallback={loading}>
              <Leaderboard />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
