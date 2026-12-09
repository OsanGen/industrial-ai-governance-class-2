"use strict";

const { createCipheriv, randomBytes } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const [source, keyFile] = process.argv.slice(2);
if (!source || !keyFile) {
  process.stderr.write("Usage: node authoring/pack_speaker_notes.cjs <private notes JSON> <private key file>\n");
  process.exit(1);
}

const plaintext = readFileSync(source);
const { pages } = JSON.parse(plaintext);
if (!Array.isArray(pages) || pages.length !== 61 ||
    pages.some((page, index) => page.page !== index + 1 || !page.navigation_key || typeof page.say !== "string" || !page.say.trim()) ||
    new Set(pages.map(page => page.navigation_key)).size !== pages.length) {
  throw Error("Expected 61 complete speaker notes with distinct navigation keys");
}

let key;
try {
  key = readFileSync(keyFile);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  key = randomBytes(32);
  writeFileSync(keyFile, key, { flag: "wx", mode: 0o600 });
}
if (key.length !== 32) throw Error("Expected a 32-byte instructor key");

const iv = randomBytes(12);
const cipher = createCipheriv("aes-256-gcm", key, iv);
cipher.setAAD(Buffer.from("SPC Class 2 speaker notes v1"));
const ciphertext = Buffer.concat([iv, cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
writeFileSync(resolve(__dirname, "../speaker-notes.enc"), ciphertext);
process.stdout.write(`Packed ${pages.length} encrypted speaker notes.\n`);
