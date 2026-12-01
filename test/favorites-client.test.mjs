import { expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  favoriteDisplayCount,
  useFavoriteArrivals,
} from "../lib/favorite-arrival-store";

mock.module("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
}));
const { useFavorites } = await import("@/hooks/useFavorites");

function FavoriteCount() {
  const favorites = useFavorites();
  return createElement(
    "span",
    null,
    favorites.favoriteIds.join(",") || "empty",
  );
}

test("favorite UI reads only the current account's query cache", () => {
  const cache = new QueryClient();
  cache.setQueryData(["customer", "favorites", "first"], {
    customerId: "first",
    favoriteIds: ["first-product"],
  });
  cache.setQueryData(["customer", "favorites", "second"], {
    customerId: "second",
    favoriteIds: ["second-product"],
  });
  const render = () =>
    renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: cache },
        createElement(FavoriteCount),
      ),
    );
  try {
    cache.setQueryData(["customer", "session"], { customer: { id: "first" } });
    expect(render()).toContain("first-product");
    cache.setQueryData(["customer", "session"], { customer: { id: "second" } });
    expect(render()).toContain("second-product");
    expect(render()).not.toContain("first-product");
    cache.setQueryData(["customer", "session"], null);
    expect(render()).toContain("empty");
    expect(render()).not.toContain("second-product");
  } finally {
    cache.clear();
  }
});

test("navbar counts wait for arrival and successful persistence in either order", () => {
  const { hold, release } = useFavoriteArrivals.getState();
  const count = (ids, customer = "first") =>
    favoriteDisplayCount(
      ids,
      customer,
      useFavoriteArrivals.getState().arrivals,
    );
  try {
    hold("first", "new-product");
    expect(count(["existing", "new-product"])).toBe(1);
    expect(count(["existing", "new-product"], "second")).toBe(2);
    release("first", "new-product");
    expect(count(["existing", "new-product"])).toBe(2);
    hold("first", "slow-product");
    release("first", "slow-product");
    expect(count(["existing"])).toBe(1);
    expect(count(["existing", "slow-product"])).toBe(2);
    hold("first", "failed-product");
    release("first", "failed-product");
    expect(count(["existing"])).toBe(1);
  } finally {
    useFavoriteArrivals.setState({ arrivals: [] });
  }
});
