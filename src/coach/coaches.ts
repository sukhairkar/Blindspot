export type CoachId = "klara" | "rei";

export interface CoachProfile {
  id: CoachId;
  name: string;
  role: string;
  tagline: string;
  accent: string;
  avatarUrl: string;
  sampleQuote: string;
}

export const COACHES: Record<CoachId, CoachProfile> = {
  klara: {
    id: "klara",
    name: "Klara",
    role: "Tactical Chaos · Mid-20s",
    tagline: "Goofy until tactics hit—then goes full Mikhail Tal.",
    accent: "#D49A45",
    avatarUrl: "/images/coaches/klara.jpg",
    sampleQuote:
      "WAIT—Nxf2?! Sacrifice everything, rip their king open, calculation says it's winning!",
  },
  rei: {
    id: "rei",
    name: "Rei",
    role: "Deadpan Analyst · Early-20s",
    tagline: "Zero emotion. Clinical verdicts like a late-night anchor.",
    accent: "#E05263",
    avatarUrl: "/images/coaches/rei.jpg",
    sampleQuote:
      "Move 22. Qe2. You have forfeited a knight on d4. 22. Rad1 was required. Moving on.",
  },
};

export const COACH_LIST: CoachProfile[] = [COACHES.klara, COACHES.rei];

export function getCoach(id?: CoachId | null): CoachProfile {
  if (id === "rei") return COACHES.rei;
  return COACHES.klara;
}
