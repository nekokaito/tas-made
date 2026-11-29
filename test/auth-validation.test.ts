import { test } from "node:test";
import assert from "node:assert/strict";
import { customerLoginInput, customerSignupInput } from "../lib/auth/schemas";

const signup = {
  name: "  Billu  ",
  email: " BILLU@example.com ",
  phone: "01700000000",
  password: "cozy-crochet-password",
  confirmPassword: "cozy-crochet-password",
};
test("customer signup normalizes profile fields without modifying passwords", () => {
  const result = customerSignupInput.parse(signup);
  assert.equal(result.name, "Billu");
  assert.equal(result.email, "billu@example.com");
  assert.equal(result.password, signup.password);
  assert.equal(
    customerSignupInput.safeParse({ ...signup, phone: "" }).success,
    false,
  );
  assert.equal(
    customerSignupInput.safeParse({ ...signup, phone: undefined }).success,
    false,
  );
});
test("signup accepts six-character passwords and rejects shorter passwords", () => {
  for (const password of ["abc123", "123456", "abcde", ""]) {
    const result = customerSignupInput.safeParse({
      ...signup,
      password,
      confirmPassword: password,
    });
    assert.equal(result.success, password.length >= 6);
    if (!result.success)
      assert.ok(
        result.error.issues.some(
          (issue) => issue.path[0] === "password" && issue.code === "too_small",
        ),
      );
  }
});

test("signup rejects invalid profile data, mismatched passwords and privilege fields", () => {
  for (const change of [
    { name: " " },
    { email: "invalid" },
    { phone: "not-a-number" },
    { phone: "()----()" },
    { password: "short" },
    { confirmPassword: "different" },
    { is_blocked: false },
    { role: "admin" },
    { id: "other-user" },
    { password: "a".repeat(73), confirmPassword: "a".repeat(73) },
  ])
    assert.equal(
      customerSignupInput.safeParse({ ...signup, ...change }).success,
      false,
    );
  assert.equal(
    customerLoginInput.safeParse({
      email: "billu@example.com",
      password: "existing-password",
    }).success,
    true,
  );
});
