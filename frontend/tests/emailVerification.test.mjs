import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import { ApiError, confirmEmailVerification, requestEmailVerification } from "../src/services/api.js";
import { writeTokens } from "../src/services/authStorage.js";

let vite;

before(async () => {
  vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: "custom" });
});

after(async () => {
  await vite?.close();
});

test("dashboard verification banner is shown only for an unverified profile", async () => {
  const { default: Banner } = await vite.ssrLoadModule("/src/components/EmailVerificationBanner.jsx");
  const banner = renderToStaticMarkup(createElement(Banner, { verified: false }));
  assert.match(banner, /Verify your email address to receive reminders/);
  assert.match(banner, /<button[^>]*>Verify Email<\/button>/);
  assert.equal(renderToStaticMarkup(createElement(Banner, { verified: true })), "");
  assert.equal(renderToStaticMarkup(createElement(Banner)), "");
});

test("confirmation page requires a link token and an explicit click", async () => {
  const { default: VerifyEmail } = await vite.ssrLoadModule("/src/pages/VerifyEmail.jsx");
  const renderPage = (route) => renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [route] }, createElement(VerifyEmail)),
  );
  const withToken = renderPage("/verify-email#token=sensitive-token");
  assert.match(withToken, /<button[^>]*>Verify Email<\/button>/);
  assert.doesNotMatch(withToken, /sensitive-token/);
  const withoutToken = renderPage("/verify-email");
  assert.match(withoutToken, /role="alert">This verification link is invalid/);
  assert.doesNotMatch(withoutToken, /<button/);
});

test("verification requests use student auth and preserve resend errors", async (t) => {
  const storage = new Map();
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.match(url, /\/auth\/email\/request\/$/);
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer access-token");
    return Response.json({ detail: "Please wait before resending." }, { status: 429 });
  });
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  });
  t.after(() => {
    if (previousStorage) Object.defineProperty(globalThis, "localStorage", previousStorage);
    else delete globalThis.localStorage;
  });
  writeTokens({ access: "access-token", refresh: "refresh-token" });
  await assert.rejects(requestEmailVerification(), (error) => (
    error instanceof ApiError && error.status === 429 &&
    error.data.detail === "Please wait before resending."
  ));
});

test("verification confirmation posts the token without student auth", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.match(url, /\/auth\/email\/confirm\/$/);
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(options.body), { token: "verification-token" });
    return Response.json({ email_verified: true });
  });
  assert.deepEqual(await confirmEmailVerification("verification-token"), { email_verified: true });
});
