"use client";

import { create } from "zustand";

interface UIState {
  mobileNavOpen: boolean;
  notificationsOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  toggleMobileNav: () => void;
  setNotificationsOpen: (open: boolean) => void;
  toggleNotifications: () => void;
  closeOverlays: () => void;
}

/** Client-only UI shell state (drawers, popovers). Server data lives in TanStack Query. */
export const useUIStore = create<UIState>((set) => ({
  mobileNavOpen: false,
  notificationsOpen: false,
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  toggleMobileNav: () => set((s) => ({ mobileNavOpen: !s.mobileNavOpen })),
  setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
  toggleNotifications: () => set((s) => ({ notificationsOpen: !s.notificationsOpen })),
  closeOverlays: () => set({ mobileNavOpen: false, notificationsOpen: false }),
}));
