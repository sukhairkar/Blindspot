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
    avatarUrl: "/images/coaches/klara.png",
    sampleQuote:
      "WAIT—Nxf2?! Sacrifice everything, rip their king open, calculation says it's winning!",
  },
  rei: {
    id: "rei",
    name: "Rei",
    role: "Deadpan Analyst · Early-20s",
    tagline: "Deadpan, unbothered, dry posh wit—never smiles, never rattles.",
    accent: "#E05263",
    avatarUrl: "/images/coaches/rei.png",
    sampleQuote:
      "Right. You've just left that knight out in the rain on d4. I'd have played Rad1, myself.",
  },
};

export const COACH_LIST: CoachProfile[] = [COACHES.klara, COACHES.rei];

export function getCoach(id?: CoachId | null): CoachProfile {
  if (id === "rei") return COACHES.rei;
  return COACHES.klara;
}
