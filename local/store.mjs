// SPDX-License-Identifier: Apache-2.0

import { RespClient } from "./resp.mjs";

const client = new RespClient({
  host: process.env.REDIS_HOST || "redis",
  port: process.env.REDIS_PORT || 6379,
});

async function writeJson(key, value) {
  await client.set(key, JSON.stringify(value));
}

export const store = {
  ping: () => client.ping(),
  reliability: async () => {
    const raw = await client.get("robostew:v2:reliability");
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value.schema !== 2 || !Array.isArray(value.events) || !Array.isArray(value.closed))
      throw new Error("invalid_state");
    return value;
  },
  saveReliability: value => writeJson("robostew:v2:reliability", value),
};
