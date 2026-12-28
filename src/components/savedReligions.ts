const KEY = "religions";

/** The religions chosen on an earlier visit, or null if there are none to go by. An empty list means all of them. */
export function readReligions(known: string[]): string[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!Array.isArray(saved)) return null;
    const chosen = known.filter((id) => saved.includes(id));
    return saved.length && !chosen.length ? null : chosen;
  } catch {
    return null;
  }
}

export function saveReligions(chosen: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(chosen));
  } catch {
    // Without storage the choice lasts for this visit only.
  }
}
