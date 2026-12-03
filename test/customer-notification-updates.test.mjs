import { expect, mock, test } from "bun:test";

let receiveChange;
const channel = {
  on: mock((kind, filter, callback) => {
    receiveChange = callback;
    return channel;
  }),
  subscribe: mock(() => channel),
};
const removeChannel = mock();
const playSoundEffect = mock();

mock.module("@/lib/supabase/client", () => ({
  createClient: () => ({ channel: () => channel, removeChannel }),
}));
mock.module("@/lib/sound-effects", () => ({ playSoundEffect }));

const { subscribeToCustomerNotifications } =
  await import("@/lib/customer-notification-updates");

test("only new unread notifications for this customer play the sound", () => {
  const refresh = mock();
  const unsubscribe = subscribeToCustomerNotifications("customer-1", refresh);
  expect(channel.on.mock.calls[0].slice(0, 2)).toEqual([
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table: "notifications",
      filter: "user_id=eq.customer-1",
    },
  ]);
  expect(playSoundEffect).not.toHaveBeenCalled();

  const notice = { id: "new", user_id: "customer-1", is_read: false };
  receiveChange({ eventType: "UPDATE", new: { ...notice, is_read: true } });
  expect(refresh).toHaveBeenCalledTimes(1);
  receiveChange({ eventType: "DELETE" });
  receiveChange({ eventType: "INSERT", new: { ...notice, user_id: "other" } });
  receiveChange({ eventType: "INSERT", new: { ...notice, is_read: true } });
  expect(playSoundEffect).not.toHaveBeenCalled();

  receiveChange({ eventType: "INSERT", new: notice });
  receiveChange({ eventType: "INSERT", new: notice });
  receiveChange({ eventType: "INSERT", new: { ...notice, id: "another" } });
  expect(playSoundEffect.mock.calls).toEqual([
    ["notification"],
    ["notification"],
  ]);

  unsubscribe();
  receiveChange({ eventType: "INSERT", new: { ...notice, id: "late" } });
  expect(removeChannel).toHaveBeenCalledWith(channel);
  expect(playSoundEffect).toHaveBeenCalledTimes(2);
  expect(refresh).toHaveBeenCalledTimes(7);
});
