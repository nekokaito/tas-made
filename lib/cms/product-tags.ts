import { productInput } from "./schemas";

export function commitProductTags(tags: string[], input: string) {
  const candidate = [...tags];
  for (const tag of input.split(/[\s,]+/).filter(Boolean))
    if (!candidate.some((value) => value.toLowerCase() === tag.toLowerCase()))
      candidate.push(tag);
  const result = productInput.shape.tags.safeParse(candidate);
  if (!result.success)
    return {
      tags,
      input,
      error: "Use up to 20 tags, each at most 40 characters.",
    };
  return { tags: result.data, input: "", error: "" };
}
