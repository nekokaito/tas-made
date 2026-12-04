import assert from "node:assert/strict";
import { test } from "node:test";
import { createOnboardingAudio } from "@/lib/onboarding-audio";
import { canOfferOnboarding, shouldOpenOnboarding } from "@/lib/onboarding";
import { useOnboardingStore } from "@/lib/onboarding-store";
import {
  forgetSyncedOnboarding,
  pendingOnboarding,
  rememberOnboarding,
} from "@/lib/onboarding-progress";

test("unsynced exits are remembered per customer until saved, without downgrading completion", () => {
  const records = new Map<string, string>();
  const storage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => {
      records.set(key, value);
    },
    removeItem: (key: string) => {
      records.delete(key);
    },
  };
  assert.equal(rememberOnboarding("alice", "dismissed", storage), "dismissed");
  assert.equal(pendingOnboarding("alice", storage), "dismissed");
  assert.equal(pendingOnboarding("bob", storage), undefined);
  assert.equal(rememberOnboarding("alice", "completed", storage), "completed");
  assert.equal(rememberOnboarding("alice", "dismissed", storage), "completed");
  forgetSyncedOnboarding("alice", "dismissed", storage);
  assert.equal(pendingOnboarding("alice", storage), "completed");
  forgetSyncedOnboarding("alice", "completed", storage);
  assert.equal(pendingOnboarding("alice", storage), undefined);
});

test("eligibility waits for the authenticated customer's result and excludes checkout and auth", () => {
  const base = {
    customerId: "alice",
    status: undefined,
    replayCustomer: null,
    verifiedSignupCustomer: null,
    alreadyPresented: false,
  };
  assert.equal(shouldOpenOnboarding(base), false);
  assert.equal(
    shouldOpenOnboarding({
      ...base,
      status: { customerId: "bob", status: "unseen" },
    }),
    false,
  );
  assert.equal(
    shouldOpenOnboarding({
      ...base,
      status: { customerId: "alice", status: "unseen" },
    }),
    true,
  );
  for (const status of ["dismissed", "completed"] as const) {
    assert.equal(
      shouldOpenOnboarding({
        ...base,
        status: { customerId: "alice", status },
        verifiedSignupCustomer: "alice",
      }),
      false,
    );
    assert.equal(
      shouldOpenOnboarding({
        ...base,
        status: { customerId: "alice", status },
        replayCustomer: "alice",
      }),
      true,
    );
  }
  for (const path of [
    "/login",
    "/signup",
    "/forgot-password",
    "/checkout",
    "/cms",
    "/auth/callback",
    "/bag",
  ]) {
    assert.equal(canOfferOnboarding(path, false), false, path);
  }
  assert.equal(canOfferOnboarding("/profile", false), true);
  assert.equal(canOfferOnboarding("/profile", true), false);
});

test("verified signup opens automatically for that account while onboarding status is unavailable", () => {
  const store = useOnboardingStore;
  const initial = store.getState();
  try {
    store.getState().verifiedSignup("alice");
    const eligibility = {
      customerId: "alice",
      status: undefined,
      replayCustomer: null,
      verifiedSignupCustomer: store.getState().verifiedSignupCustomer,
      alreadyPresented: false,
    };
    assert.equal(shouldOpenOnboarding(eligibility), true);
    assert.equal(
      shouldOpenOnboarding({ ...eligibility, customerId: "bob" }),
      false,
    );
    store.getState().present("alice");
    assert.equal(store.getState().verifiedSignupCustomer, null);
    assert.equal(
      shouldOpenOnboarding({ ...eligibility, alreadyPresented: true }),
      false,
    );
  } finally {
    store.setState(initial, true);
  }
});

test("a presented guide is not repeated during session changes and can be reopened from the profile", () => {
  const store = useOnboardingStore;
  const initial = store.getState();
  try {
    store.getState().replay("alice");
    store.getState().present("alice");
    const options = {
      customerId: "alice",
      status: { customerId: "alice", status: "unseen" as const },
      replayCustomer: store.getState().replayCustomer,
      verifiedSignupCustomer: null,
      alreadyPresented: store.getState().presentedFor.has("alice"),
    };
    assert.equal(shouldOpenOnboarding(options), false);
    store.getState().replay("alice");
    assert.equal(
      shouldOpenOnboarding({
        ...options,
        replayCustomer: store.getState().replayCustomer,
      }),
      true,
    );
    assert.equal(
      shouldOpenOnboarding({
        customerId: "bob",
        status: undefined,
        replayCustomer: store.getState().replayCustomer,
        alreadyPresented: store.getState().presentedFor.has("bob"),
        verifiedSignupCustomer: null,
      }),
      false,
    );
  } finally {
    store.setState(initial, true);
  }
});

test("autoplay denial can be retried once with sound, and closing pauses even a pending play", async () => {
  let plays = 0;
  let pauses = 0;
  let resolvePlay: () => void = () => {};
  const audio = {
    muted: false,
    play() {
      plays++;
      if (plays === 1)
        return Promise.reject(new DOMException("Blocked", "NotAllowedError"));
      if (plays === 2) return Promise.resolve();
      return new Promise<void>((resolve) => {
        resolvePlay = resolve;
      });
    },
    pause() {
      pauses++;
    },
  };
  const failed = () => assert.fail("Autoplay denial can be retried");
  const session = createOnboardingAudio(audio, failed);
  await session.play();
  session.mute(true);
  await session.play();
  assert.equal(plays, 1);
  session.mute(false);
  await Promise.all([session.play(), session.play()]);
  await session.play();
  assert.equal(plays, 2);
  session.stop();
  assert.equal(pauses, 1);

  const next = createOnboardingAudio(audio, failed);
  const pending = next.play();
  next.stop();
  resolvePlay();
  await pending;
  assert.equal(pauses, 3);
});

test("missing or unreadable audio fails once without blocking the guide", async () => {
  let plays = 0;
  let failures = 0;
  const audio = {
    muted: false,
    async play() {
      plays++;
      throw new DOMException("Missing", "NotSupportedError");
    },
    pause() {},
  };
  const session = createOnboardingAudio(audio, () => {
    failures++;
  });
  await session.play();
  await session.play();
  session.stop();
  assert.equal(plays, 1);
  assert.equal(failures, 1);
});
