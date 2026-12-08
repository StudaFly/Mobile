import { create } from 'zustand';

interface MobilityStore {
  activeMobilityId: string | null;
  loadedForUserId: string | null;
  setActiveMobilityId: (id: string) => void;
  setLoaded: (userId: string, mobilityId: string | null) => void;
  reset: () => void;
}

export const useMobilityStore = create<MobilityStore>((set) => ({
  activeMobilityId: null,
  loadedForUserId: null,
  setActiveMobilityId: (id) => set({ activeMobilityId: id }),
  setLoaded: (userId, mobilityId) => set({ loadedForUserId: userId, activeMobilityId: mobilityId }),
  reset: () => set({ activeMobilityId: null, loadedForUserId: null }),
}));
