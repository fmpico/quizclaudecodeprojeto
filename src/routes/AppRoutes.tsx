import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from '../components/Layout';
import Home from './Home';
import Quiz from './Quiz';
import Result from './Result';

const Review = lazy(() => import('./Review'));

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
            <Suspense fallback={<p className="pt-4">Carregando…</p>}>
              <Review />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
