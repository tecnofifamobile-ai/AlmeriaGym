import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { photoAccess, verifyPhotoAccess } from "../src/lib/whatsapp/photo-access";

const id = "45b509e0-ea46-4dc7-a205-cea805c6c788", secret = "a".repeat(64), now = 100000000;
test("photo capability authorizes only one student and expires within an hour", () => {
  const { expires, token } = photoAccess(id, secret, now);
  assert.equal(verifyPhotoAccess(id, expires, token, secret, now), true);
  assert.equal(verifyPhotoAccess("35b509e0-ea46-4dc7-a205-cea805c6c788", expires, token, secret, now), false);
  assert.equal(verifyPhotoAccess(id, expires, token, "b".repeat(64), now), false);
  assert.equal(verifyPhotoAccess(id, expires, token, secret, now + 3600000), false);
  assert.equal(verifyPhotoAccess(id, expires + 1, token, secret, now), false);
  assert.equal(verifyPhotoAccess(id, expires, "zz".repeat(32), secret, now), false);
  assert.equal(verifyPhotoAccess(id, expires, token, "", now), false);
  assert.throws(() => photoAccess("../documento", secret, now));
});
test("VM and Vercel share the same scoped photo signer", () => {
  assert.equal(readFileSync("services/whatsapp/photo-access.ts", "utf8"), readFileSync("src/lib/whatsapp/photo-access.ts", "utf8"));
});
