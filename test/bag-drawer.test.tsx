import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import BagTrigger from "../components/shared/bag-trigger";
import { useBagDrawer } from "../lib/bag-drawer-store";
import { syncDialogCursor } from "../lib/dialog-cursor";
import {
  useCartStore,
  selectCartSubtotal,
  selectCartItemCount,
} from "../lib/cart-store";

test("bag opens and closes independently of the persisted cart", () => {
  const original = useCartStore.getState().items;
  useCartStore.setState({
    items: [
      {
        product: {
          id: "one",
          name: "Crochet",
          price: 250,
          image: "/photo.jpg",
        },
        quantity: 2,
      },
    ],
  });
  useBagDrawer.setState({ isOpen: false, hasOpened: false });
  try {
    assert.equal(useBagDrawer.getState().hasOpened, false);
    useBagDrawer.getState().open();
    assert.equal(useBagDrawer.getState().isOpen, true);
    assert.equal(useBagDrawer.getState().hasOpened, true);
    useBagDrawer.getState().close();
    useBagDrawer.getState().close();
    assert.equal(useBagDrawer.getState().isOpen, false);
    assert.equal(useBagDrawer.getState().hasOpened, true);
    assert.equal(selectCartItemCount(useCartStore.getState()), 2);
    assert.equal(selectCartSubtotal(useCartStore.getState()), 500);
    useBagDrawer.getState().open();
    assert.equal(useBagDrawer.getState().isOpen, true);
  } finally {
    useCartStore.setState({ items: original });
    useBagDrawer.setState({ isOpen: false, hasOpened: false });
  }
});

test("bag quantity updates use current stock and reject invalid increases", () => {
  const { items, addItem, addCustomOrderItem, changeQuantity } =
    useCartStore.getState();
  const product = {
    id: "one",
    name: "Crochet",
    price: 250,
    image: "/photo.jpg",
    stock: 5,
  };
  const customProduct = { ...product, id: "custom:one", customOrderId: "one" };
  const count = () => selectCartItemCount(useCartStore.getState());

  useCartStore.setState({ items: [] });
  try {
    addItem(product);
    addItem({ ...product, stock: 3 });
    for (const invalid of [2, 0.5, NaN, Infinity]) {
      changeQuantity(product.id, invalid);
      assert.equal(count(), 2);
    }
    changeQuantity(product.id, 1);
    assert.equal(count(), 3);
    changeQuantity(product.id, 1);
    assert.equal(count(), 3);

    addCustomOrderItem(customProduct);
    changeQuantity(customProduct.id, -1);
    changeQuantity(product.id, -3);
    assert.equal(count(), 1);
  } finally {
    useCartStore.setState({ items });
  }
});

test("bag trigger is an accessible dialog button rather than a navigation link", () => {
  const markup = renderToStaticMarkup(
    <BagTrigger aria-label="View bag" data-bag-target="mobile">
      Bag
    </BagTrigger>,
  );
  assert.match(markup, /<button/);
  assert.match(markup, /type="button"/);
  assert.match(markup, /aria-haspopup="dialog"/);
  assert.match(markup, /aria-controls="purchase-bag"/);
  assert.match(markup, /data-bag-target="mobile"/);
  assert.doesNotMatch(markup, /href=/);
});

test("late and replacement cursors follow the bag through close, reopen and removal", () => {
  let open = true;
  let mounted = true;
  let moves = 0;
  const body = {
    appendChild(node: { parentElement: unknown }) {
      node.parentElement = this;
      moves++;
    },
  };
  const modal = {
    appendChild: body.appendChild,
  };
  const sidebar = { appendChild: body.appendChild };
  let focusedModal: typeof sidebar | null = null;
  const ownerDocument = {
    body,
    activeElement: {
      closest: (selector: string) => selector === "dialog:modal" ? focusedModal : null,
    },
    querySelector: (selector: string) => selector === "dialog:modal" && mounted && open ? modal : null,
  };
  const cursor = { ownerDocument, parentElement: body as unknown };
  const sync = () => syncDialogCursor(cursor as unknown as HTMLElement);
  sync();
  assert.equal(cursor.parentElement, modal);
  sync();
  assert.equal(
    moves,
    1,
    "observer callbacks must not repeatedly move the cursor",
  );
  const replacement = { ownerDocument, parentElement: body as unknown };
  syncDialogCursor(replacement as unknown as HTMLElement);
  assert.equal(replacement.parentElement, modal);
  open = false;
  sync();
  assert.equal(cursor.parentElement, body);
  open = true;
  sync();
  assert.equal(cursor.parentElement, modal);
  focusedModal = sidebar;
  sync();
  assert.equal(cursor.parentElement, sidebar);
  focusedModal = null;
  sync();
  assert.equal(cursor.parentElement, modal);
  mounted = false;
  sync();
  assert.equal(cursor.parentElement, body);
});
