import express from "express";
import {
  forwardExecute,
  forwardRuntimes,
  buildSimpleRunBody,
  type SimpleRunInput,
} from "./piston.js";

const PORT = Number(process.env.PORT ?? "8080");
const PISTON_URL = (process.env.PISTON_URL ?? "http://127.0.0.1:2000").replace(/\/$/, "");
const API_KEY = process.env.SANDBOX_API_KEY ?? "";
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "";

function authOk(req: express.Request): boolean {
  if (!API_KEY) return true;
  const h = req.headers.authorization;
  if (h?.startsWith("Bearer ") && h.slice(7) === API_KEY) return true;
  if (req.headers["x-sandbox-key"] === API_KEY) return true;
  return false;
}

function authMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (req.path === "/health") return next();
  if (!API_KEY) {
    console.warn("[gateway] SANDBOX_API_KEY is unset — do not expose this port to the internet.");
    return next();
  }
  if (!authOk(req)) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
  next();
}

function corsHeaders(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (CORS_ORIGIN) {
    res.setHeader("Access-Control-Allow-Origin", CORS_ORIGIN === "*" ? "*" : CORS_ORIGIN);
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Sandbox-Key");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
}

const app = express();
app.disable("x-powered-by");
app.use(corsHeaders);
app.use(express.json({ limit: "2mb" }));
app.use(authMiddleware);

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "codie-sandbox-gateway", pistonUrl: PISTON_URL });
});

/** Codia / EMKC-kompatibilis: GET …/api/v2/piston/runtimes */
app.get("/api/v2/piston/runtimes", async (_req, res) => {
  try {
    const { status, body } = await forwardRuntimes(PISTON_URL);
    res.status(status).type("application/json").send(body);
  } catch (e) {
    res.status(502).json({ message: String(e) });
  }
});

/** Codia / EMKC-kompatibilis: POST …/api/v2/piston/execute */
app.post("/api/v2/piston/execute", async (req, res) => {
  try {
    const { status, body } = await forwardExecute(PISTON_URL, req.body);
    res.status(status).type("application/json").send(body);
  } catch (e) {
    res.status(502).json({ message: String(e) });
  }
});

/** Egyszerű JSON API (új klienseknek) */
app.post("/v1/run", async (req, res) => {
  const input = req.body as SimpleRunInput;
  try {
    const payload = buildSimpleRunBody(input);
    const { status, body } = await forwardExecute(PISTON_URL, payload);
    res.status(status).type("application/json").send(body);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.status(400).json({ message: msg });
  }
});

app.get("/v1/runtimes", async (_req, res) => {
  try {
    const { status, body } = await forwardRuntimes(PISTON_URL);
    res.status(status).type("application/json").send(body);
  } catch (e) {
    res.status(502).json({ message: String(e) });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[gateway] listening on :${PORT} → piston ${PISTON_URL}`);
});
