// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from "node:crypto";
import { mkdir, open, chmod, chown, readFile } from "node:fs/promises";
const directory = "/run/robostew", file = directory + "/collector-token";
await mkdir(directory, { recursive: true });
try {
  const handle = await open(file, "wx", 0o600);
  await handle.writeFile(randomBytes(32).toString("hex"));
  await handle.close();
} catch (error) { if (error.code !== "EEXIST") throw new Error("credential_initialization_failed"); }
if (!/^[a-f0-9]{64}$/.test(await readFile(file, "utf8"))) throw new Error("invalid_local_credential");
await chown(directory, 1000, 1000); await chmod(directory, 0o700);
await chown(file, 1000, 1000); await chmod(file, 0o600);
await mkdir("/bootstrap-data", { recursive: true });
await chown("/bootstrap-data", 1000, 1000); await chmod("/bootstrap-data", 0o700);
await mkdir("/bootstrap-collector", { recursive: true });
await chown("/bootstrap-collector", 1000, 1000); await chmod("/bootstrap-collector", 0o700);
console.log("Scoped local collector credential ready; value not displayed.");
