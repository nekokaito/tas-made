import type { QueryClient } from "@tanstack/react-query";
import type { SessionScope } from "./session-scope";

export function resetSessionCache(
  cache: QueryClient,
  scope: SessionScope = "customer",
) {
  const privateQuery = (query: { queryKey: readonly unknown[] }) =>
    query.queryKey[0] === scope;
  // Cancellation synchronously aborts in-flight queries before cache removal.
  void cache.cancelQueries({ predicate: privateQuery });
  cache.removeQueries({
    predicate: (query) =>
      privateQuery(query) && query.queryKey[1] !== "session",
  });
  void cache.resetQueries({ queryKey: [scope, "session"] });
}
