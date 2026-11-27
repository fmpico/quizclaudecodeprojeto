import { createContext, useContext } from 'react';
import { createLeaderboardService, type LeaderboardService } from '../services/leaderboard';

const defaultService = createLeaderboardService();

/** Permite trocar o serviço em testes: <LeaderboardContext.Provider value={fake}>. */
export const LeaderboardContext = createContext<LeaderboardService>(defaultService);

export function useLeaderboard(): LeaderboardService {
  return useContext(LeaderboardContext);
}
