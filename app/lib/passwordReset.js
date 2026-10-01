import crypto from "node:crypto";

export function createPasswordResetToken() {
  const token = crypto.randomBytes(32).toString("hex");

  return {
    token,
    hash: hashPasswordResetToken(token),
    expires: new Date(Date.now() + 15 * 60 * 1000),
  };
}

export function hashPasswordResetToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
