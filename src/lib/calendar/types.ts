export type CalKind = "post" | "shoot" | "deal" | "other";
export type EventKind = "post" | "shoot" | "other";

/** What you can set on something you planned. */
export type EventFields = {
  kind: EventKind;
  title: string;
  day: string;
  time: string | null;
  durationMin: number | null;
  format: string;
  location: string;
  note: string;
};

/** One line on the calendar: something you planned, a date from a deal, or a reel you posted. */
export type CalItem = {
  id: string;
  source: "event" | "deal" | "posted";
  kind: CalKind;
  title: string;
  subtitle: string;
  day: string;
  /** "19:30", or null for an all-day date such as a deal deadline */
  time: string | null;
  done: boolean;
  /** Where tapping it goes: the deal, or the reel on Instagram */
  href?: string;
  external?: boolean;
  /** Present only for things you planned: these can be edited, moved and removed. */
  event?: EventFields;
};

export const KIND_LABEL: Record<CalKind, string> = { post: "Posts", deal: "Deals", shoot: "Shoots", other: "Other" };

/** What spoken words turn into, once the days and events they mean are worked out. */
export type CalOp =
  | { type: "add"; fields: EventFields }
  | { type: "move"; id: string; title: string; from: { day: string; time: string | null }; to: { day: string; time: string | null } }
  | { type: "delete"; id: string; title: string; fields: EventFields };
