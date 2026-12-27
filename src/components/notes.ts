import type { Basis, DatePrecision, LocationCertainty } from "@/timeline/types";

export const PRECISION_NOTES: Record<DatePrecision, string> = {
  exact: "Well-attested date",
  approximate: "Approximate date",
  traditional: "Traditional date, resting on scripture or religious tradition without firm outside evidence",
  undated: "No agreed date, so it is placed by its order in the story",
};

export const CERTAINTY_NOTES: Record<LocationCertainty, string> = {
  known: "known site",
  traditional: "traditional or disputed site",
  approximate: "approximate area",
};

export const BASIS_NOTES: Record<Basis, { name: string; detail: string }> = {
  scripture: { name: "Told in scripture", detail: "Told in scripture" },
  early: { name: "Early tradition", detail: "Early tradition, first written down within about three centuries" },
  later: { name: "Later tradition", detail: "Later tradition, first written down more than about three centuries afterwards" },
};
