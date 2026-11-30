import crypto from "node:crypto";
import http from "node:http";

export function verifyWebhookSignature(
  payload: string | Buffer,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(payload).digest("hex");

  const sigBuf = Buffer.from(signatureHeader, "utf8");
  const expBuf = Buffer.from(expected, "utf8");

  if (sigBuf.length !== expBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function createWebhookServer(
  secret: string,
  onReleaseEvent: (payload: any) => Promise<void> | void,
): http.Server {
  return http.createServer(async (req, res) => {
    if (req.method !== "POST" || req.url !== "/webhook") {
      res.writeHead(404).end("Not found");
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const rawBody = Buffer.concat(chunks);
    const sig = req.headers["x-hub-signature-256"] as string | undefined;

    if (!verifyWebhookSignature(rawBody, sig, secret)) {
      res.writeHead(401).end("Invalid signature");
      return;
    }

    const event = req.headers["x-github-event"];
    const payload = JSON.parse(rawBody.toString("utf8"));

    if (event === "release" && payload.action === "published") {
      res.writeHead(202).end("Accepted");
      Promise.resolve(onReleaseEvent(payload)).catch(console.error);
      return;
    }

    res.writeHead(200).end("Ignored");
  });
}
