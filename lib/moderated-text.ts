import { z } from "zod";

const blockedWords = new Set([
  "fuck",
  "fucking",
  "motherfucker",
  "shit",
  "bullshit",
  "bitch",
  "asshole",
  "cunt",
  "madarchod",
  "bokachoda",
  "balchoda",
  "মাদারচোদ",
  "বোকাচোদা",
]);

export function moderatedText(schema: z.ZodString, label: string) {
  return schema.superRefine((value, context) => {
    const text = value
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\u200b-\u200d\ufeff]/g, "");
    const words = text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    if (words.some((word) => blockedWords.has(word))) {
      context.addIssue({
        code: "custom",
        message: `Please reword the inappropriate language in the ${label}.`,
      });
      return;
    }
    const spam =
      /([^\s\d])\1{5,}/u.test(text) ||
      /([^\s\d]{2,4})\1{3,}/u.test(text) ||
      words.some(
        (word, i) =>
          /^(\d)\1{5,}$/.test(word) ||
          /^(?:qwerty|asdfgh|zxcvbn|qwertyuiop|asdfghjkl|zxcvbnm|asdf|jkl)+$/.test(
            word,
          ) ||
          (i >= 3 &&
            words.slice(i - 3, i).every((previous) => previous === word)),
      );
    if (spam)
      context.addIssue({
        code: "custom",
        message: `Remove the keyboard spam or repeated text in the ${label}.`,
      });
  });
}
