import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ReviewState } from "../api/contracts";

export interface ReviewEvent {
  at: string;
  kind: "note" | "decision" | "investigation";
  text: string;
  outcome?: string;
}

/**
 * Demonstration-only review store: decisions stay in this browser (localStorage).
 * In live mode these actions become POST /api/v1/reviews/... with server-side audit.
 */
interface ReviewStore {
  events: Record<string, ReviewEvent[]>;
  states: Record<string, ReviewState>;
  add: (flagId: string, e: ReviewEvent, state?: ReviewState) => void;
}

export const useReviewStore = create<ReviewStore>()(
  persist(
    (set) => ({
      events: {},
      states: {},
      add: (flagId, e, state) =>
        set((s) => ({
          events: { ...s.events, [flagId]: [...(s.events[flagId] ?? []), e] },
          states: state ? { ...s.states, [flagId]: state } : s.states,
        })),
    }),
    { name: "vais-geo-demo-reviews", version: 1 },
  ),
);
