import { create } from "zustand";

export const useBagDrawer = create<{
  isOpen: boolean;
  hasOpened: boolean;
  open: () => void;
  close: () => void;
}>((set) => ({
  isOpen: false,
  hasOpened: false,
  open: () => set({ isOpen: true, hasOpened: true }),
  close: () => set({ isOpen: false }),
}));
