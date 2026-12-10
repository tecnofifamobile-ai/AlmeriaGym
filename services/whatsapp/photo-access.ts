import { createHmac, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function signature(id: string, expires: number, secret: string) {
  return createHmac("sha256", secret).update(`whatsapp-avatar:v1:${id}:${expires}`).digest("hex");
}
export function photoAccess(id: string, secret: string, now = Date.now()) {
  if (!UUID.test(id) || secret.length < 32) throw new Error("Firma de fotografía no configurada");
  const expires = Math.floor(now / 1000) + 3600;
  return { expires, token: signature(id, expires, secret) };
}
export function verifyPhotoAccess(id: string, expires: number, token: string, secret: string, now = Date.now()) {
  const seconds = Math.floor(now / 1000);
  if (!UUID.test(id) || secret.length < 32 || !Number.isSafeInteger(expires) || expires <= seconds ||
      expires > seconds + 3600 || !/^[a-f0-9]{64}$/.test(token)) return false;
  return timingSafeEqual(Buffer.from(token, "hex"), Buffer.from(signature(id, expires, secret), "hex"));
}
