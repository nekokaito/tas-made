import type { QueryClient } from "@tanstack/react-query";

export function resetSessionCache(cache: QueryClient) {
  const privateQuery = (query: { queryKey: readonly unknown[] }) =>
    ["customer", "cms"].includes(String(query.queryKey[0]));
  // Cancellation synchronously aborts in-flight queries before cache removal.
  void cache.cancelQueries({ predicate: privateQuery });
  cache.removeQueries({
    predicate: (query) =>
      privateQuery(query) && query.queryKey[1] !== "session",
  });
  void cache.resetQueries({ queryKey: ["customer", "session"] });
  void cache.resetQueries({ queryKey: ["cms", "session"] });
}
