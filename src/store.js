import { create } from "zustand";

export const useConfiguratorStore = create((set) => ({
  loading: false,
  screenshot: () => {},
  setScreenshot: (screenshot) => set({ screenshot }),
}));
