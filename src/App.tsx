import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './routes/AppRoutes';
import { QuizProvider } from './state/QuizProvider';

export default function App() {
  return (
    <BrowserRouter>
      <QuizProvider>
        <AppRoutes />
      </QuizProvider>
    </BrowserRouter>
  );
}
