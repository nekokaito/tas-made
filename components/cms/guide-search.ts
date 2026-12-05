import { labels } from "@/lib/cms/client";
import { guideSearchPhrases, guideTopics, otherCmsTools } from "./guide-data";

const commonWords = new Set(
  "a about am an and are at be by can could do does for from get go how i if in is it me my of on or please should that the their this to up use was what when where which who why will with would you your".split(
    " ",
  ),
);

const wordAliases: Record<string, string> = {
  accounts: "account",
  alerts: "alert",
  buyers: "customer",
  buyer: "customer",
  canceled: "cancel",
  cancelled: "cancel",
  categories: "category",
  customers: "customer",
  delivered: "deliver",
  delivery: "deliver",
  disabled: "disable",
  invoices: "receipt",
  invoice: "receipt",
  listings: "listing",
  notifications: "alert",
  notification: "alert",
  orders: "order",
  paid: "payment",
  payments: "payment",
  photos: "photo",
  picture: "photo",
  pictures: "photo",
  products: "product",
  quotes: "quote",
  quotation: "quote",
  receipts: "receipt",
  reels: "reel",
  requests: "request",
  sessions: "session",
  transfers: "transfer",
  verified: "verify",
  visitors: "visitor",
  views: "view",
};

function words(value: string) {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{Mark}/gu, "")
      .match(/[a-z0-9]+/g) ?? []
  )
    .filter((word) => !commonWords.has(word))
    .map((word) =>
      Object.hasOwn(wordAliases, word) ? wordAliases[word] : word,
    );
}

function isNearMatch(term: string, candidate: string) {
  if (term.length < 5 || Math.abs(term.length - candidate.length) > 1)
    return false;
  const [shorter, longer] =
    term.length > candidate.length ? [candidate, term] : [term, candidate];
  let firstDifference = 0;
  while (
    firstDifference < shorter.length &&
    shorter[firstDifference] === longer[firstDifference]
  ) {
    firstDifference++;
  }
  if (shorter.length < longer.length) {
    return shorter.slice(firstDifference) === longer.slice(firstDifference + 1);
  }
  return (
    shorter.slice(firstDifference + 1) === longer.slice(firstDifference + 1) ||
    (shorter[firstDifference] === longer[firstDifference + 1] &&
      shorter[firstDifference + 1] === longer[firstDifference] &&
      shorter.slice(firstDifference + 2) === longer.slice(firstDifference + 2))
  );
}

const index = [
  ...guideTopics.map((topic) => ({
    section: topic.section,
    title: topic.title,
    description: topic.summary,
    steps: topic.steps,
  })),
  ...otherCmsTools.map((tool) => ({
    ...tool,
    title: labels[tool.section],
    steps: [],
  })),
].map((entry) => {
  const phrases = (guideSearchPhrases[entry.section] ?? []).map(words);
  const steps = entry.steps.map((step) => ({
    ...step,
    actions: new Set(words(step.action)),
    details: new Set(words(step.description)),
    text: ` ${words(`${step.action} ${step.description}`).join(" ")} `,
  }));
  return {
    ...entry,
    phrases,
    steps,
    primary: new Set([
      ...words(`${entry.title} ${labels[entry.section]}`),
      ...phrases.flat(),
    ]),
    secondary: new Set([
      ...words(entry.description),
      ...steps.flatMap(({ actions, details }) => [...actions, ...details]),
    ]),
  };
});

const searchableWords = new Set(index.flatMap((entry) => [...entry.primary]));
const knownWords = new Set(
  index.flatMap((entry) => [...entry.primary, ...entry.secondary]),
);

function correctTypo(term: string) {
  if (knownWords.has(term) || term.length < 5) return term;
  const matches = [...searchableWords].filter((word) =>
    isNearMatch(term, word),
  );
  return matches.length === 1 ? matches[0] : term;
}

export function searchGuide(query: string) {
  const queryWords = words(query).map(correctTypo);
  const terms = [...new Set(queryWords)];
  if (!terms.length) return [];
  const normalizedQuery = ` ${queryWords.join(" ")} `;

  return index
    .flatMap((entry) => {
      const weights = terms.map((term) => {
        if (entry.primary.has(term)) return 5;
        if (entry.secondary.has(term)) return 2;
        return 0;
      });
      if (weights.filter(Boolean).length < Math.ceil(terms.length * 0.6))
        return [];
      const phraseScore = entry.phrases.reduce(
        (score, phrase) =>
          phrase.length > 1 && normalizedQuery.includes(` ${phrase.join(" ")} `)
            ? score + 3 * phrase.length
            : score,
        0,
      );
      const stepScore = (step: (typeof entry.steps)[number]) => {
        const matches = terms.reduce(
          (score, term) =>
            score +
            (step.actions.has(term) ? 3 : step.details.has(term) ? 1 : 0),
          0,
        );
        return (
          matches +
          (terms.length > 1 && step.text.includes(normalizedQuery) ? 6 : 0)
        );
      };
      const bestStep = entry.steps.reduce<
        (typeof entry.steps)[number] | undefined
      >(
        (best, step) =>
          !best || stepScore(step) > stepScore(best) ? step : best,
        undefined,
      );
      return [
        {
          section: entry.section,
          title: entry.title,
          description: entry.description,
          steps: entry.steps,
          answer: bestStep,
          score:
            phraseScore +
            weights.reduce<number>((sum, weight) => sum + weight, 0),
        },
      ];
    })
    .sort((a, b) => b.score - a.score);
}
