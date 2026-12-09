import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 4000);

app.use(express.json());

app.get("/api/v1/health", (_req, res) => {
  res.json({ ok: true, data: { service: "api", status: "shell" } });
});

// TODO: <Connect MongoDB/Mongoose, configure Better Auth, RBAC middleware, and domain API routes>

app.listen(port, () => {
  console.log(`[api] shell listening on http://localhost:${port}`);
});
