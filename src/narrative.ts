export const VAR_KEYS = [
  "publicTrust",
  "politicalLegitimacy",
  "nationalCohesion",
  "institutionalIndependence",
  "personalBonds",
  "ideologicalPolarization",
] as const;

export type VarKey = (typeof VAR_KEYS)[number];

export const VAR_LABELS: Record<VarKey, string> = {
  publicTrust: "اعتماد عمومی",
  politicalLegitimacy: "مشروعیت سیاسی",
  nationalCohesion: "انسجام ملی",
  institutionalIndependence: "استقلال نهادی",
  personalBonds: "روابط شخصی",
  ideologicalPolarization: "قطبی‌شدن ایدئولوژیک",
};

export type NarrativeVars = Record<VarKey, number>;

export type StageChoice = "quietEscape" | "falseReport";
export type LoyaltyChoice = "unnamedPeople" | "unwrittenLaw" | "refusingLie";

export function defaultVars(): NarrativeVars {
  return {
    publicTrust: 48,
    politicalLegitimacy: 52,
    nationalCohesion: 50,
    institutionalIndependence: 46,
    personalBonds: 44,
    ideologicalPolarization: 55,
  };
}

export function clampVar(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function applyDelta(
  vars: NarrativeVars,
  delta: Partial<NarrativeVars>,
): NarrativeVars {
  const next = { ...vars };
  for (const key of VAR_KEYS) {
    const d = delta[key];
    if (typeof d === "number") next[key] = clampVar(next[key] + d);
  }
  return next;
}

export const STAGE_CHOICES: Record<
  StageChoice,
  { title: string; body: string; delta: Partial<NarrativeVars> }
> = {
  quietEscape: {
    title: "خروج از در پشتی. پرونده بسوزد.",
    body: "دانشجو از در پشتی می‌رود. کاغذها در سطل فلزی می‌سوزند. گزارش امشب ناقص می‌ماند.",
    delta: {
      publicTrust: 8,
      politicalLegitimacy: -7,
      nationalCohesion: 3,
      institutionalIndependence: 11,
      personalBonds: -9,
      ideologicalPolarization: 5,
    },
  },
  falseReport: {
    title: "گزارش ساختگی به سرگرد فرهمند",
    body: "گوشی را برمی‌دارید. می‌گویید سلول خالی بوده. فرهمند یادداشت می‌کند. فعلاً.",
    delta: {
      publicTrust: -5,
      politicalLegitimacy: 7,
      nationalCohesion: -3,
      institutionalIndependence: -8,
      personalBonds: 10,
      ideologicalPolarization: -4,
    },
  },
};

export const LOYALTY_CHOICES: Record<
  LoyaltyChoice,
  { title: string; body: string; delta: Partial<NarrativeVars> }
> = {
  unnamedPeople: {
    title: "به مردمی که هنوز اسم ندارند",
    body: "به کسی که فردا پشت همین میله‌ها می‌ایستد. هنوز اسمش در پرونده نیست.",
    delta: {
      publicTrust: 9,
      politicalLegitimacy: -4,
      nationalCohesion: 6,
      institutionalIndependence: 4,
      personalBonds: 3,
      ideologicalPolarization: -6,
    },
  },
  unwrittenLaw: {
    title: "به قانونی که هنوز نوشته نشده",
    body: "قانون امروز ابزار است. قاعده‌ای که هیچ جناحی ننوشته، هنوز مانده.",
    delta: {
      publicTrust: 2,
      politicalLegitimacy: 5,
      nationalCohesion: 4,
      institutionalIndependence: 10,
      personalBonds: -2,
      ideologicalPolarization: -3,
    },
  },
  refusingLie: {
    title: "به سکوتی که نمی‌گذارد دروغ بلند شود",
    body: "گزارشی را که حقیقت را پاک کند، امضا نمی‌کنم.",
    delta: {
      publicTrust: 5,
      politicalLegitimacy: -2,
      nationalCohesion: 1,
      institutionalIndependence: 7,
      personalBonds: -5,
      ideologicalPolarization: 2,
    },
  },
};

export function varsSummaryLines(vars: NarrativeVars): string[] {
  return VAR_KEYS.map((k) => `${VAR_LABELS[k]}: ${vars[k]}`);
}
