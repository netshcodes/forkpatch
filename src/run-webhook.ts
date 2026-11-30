// src/run-webhook.ts
import "dotenv/config";
import { createWebhookServer } from "./webhook.js";

const secret = process.env.GITHUB_WEBHOOK_SECRET;
if (!secret) throw new Error("Missing GITHUB_WEBHOOK_SECRET in .env");

const server = createWebhookServer(secret, async (payload) => {
  console.log(
    `Release published: ${payload.release.tag_name} in ${payload.repository.full_name}`,
  );
});

server.listen(3000, () =>
  console.log("Listening on http://localhost:3000/webhook"),
);
