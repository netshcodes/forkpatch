import crypto from "node:crypto";
import { describe, it, expect, vi, afterEach } from "vitest";
import { createWebhookServer } from "../src/webhook.js";

function sign(body: string, secret: string): string {
  return (
    "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex")
  );
}

describe("Milestone 6: Webhook HMAC-SHA256 Security", () => {
  const servers: Array<{ close: () => void }> = [];
  afterEach(() => {
    while (servers.length) servers.pop()?.close();
  });

  it("returns 202 for valid HMAC signature on release published", async () => {
    const secret = "test-webhook-secret";
    const handler = vi.fn();
    const server = createWebhookServer(secret, handler);
    servers.push(server);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;
    const body = JSON.stringify({
      action: "published",
      release: { tag_name: "v1.0.0" },
    });

    const res = await fetch(`http://localhost:${port}/webhook`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-github-event": "release",
        "x-hub-signature-256": sign(body, secret),
      },
      body,
    });

    expect(res.status).toBe(202);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("returns 401 for tampered body or missing signature", async () => {
    const secret = "test-webhook-secret";
    const handler = vi.fn();
    const server = createWebhookServer(secret, handler);
    servers.push(server);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;
    const body = JSON.stringify({ action: "published" });

    const tampered = await fetch(`http://localhost:${port}/webhook`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-github-event": "release",
        "x-hub-signature-256": sign(body, "wrong-secret"),
      },
      body,
    });

    const missing = await fetch(`http://localhost:${port}/webhook`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-github-event": "release",
      },
      body,
    });

    expect(tampered.status).toBe(401);
    expect(missing.status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
  });
});
