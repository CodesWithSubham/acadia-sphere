import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const isWin = process.platform === "win32";
const venvPy = join(root, ".venv", isWin ? "Scripts/python.exe" : "bin/python");

function findPython() {
  const candidates = isWin
    ? [
        ["py", ["-3.13"]],
        ["python3.13", []],
        ["python3", []],
        ["python", []],
      ]
    : [
        ["python3.13", []],
        ["python3", []],
        ["python", []],
      ];

  for (const [cmd, args] of candidates) {
    const res = spawnSync(cmd, [...args, "-c", "import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)"], {
      stdio: "ignore",
    });
    if (res.status === 0) return [cmd, args];
  }
  console.error("No Python 3.11+ interpreter found (tried Python 3.13 first).");
  process.exit(1);
}

function runSync(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: root, stdio: "inherit" });
  if (res.error) {
    console.error(res.error.message);
    process.exit(1);
  }
  return res.status ?? 1;
}

function requireVenv() {
  if (!existsSync(venvPy)) {
    console.error('Missing apps/ml-service/.venv. Run "pnpm ml:install" first.');
    process.exit(1);
  }
}

const [command, ...extraArgs] = process.argv.slice(2);

if (command === "install") {
  if (!existsSync(venvPy)) {
    const [pyCmd, pyArgs] = findPython();
    const status = runSync(pyCmd, [...pyArgs, "-m", "venv", ".venv"]);
    if (status !== 0) process.exit(status);
  }
  process.exit(runSync(venvPy, ["-m", "pip", "install", "-r", "requirements.txt", ...extraArgs]));
} else if (command === "dev") {
  requireVenv();
  const args = ["-m", "uvicorn", "app.asgi:app", "--reload", "--port", "8000"];
  if (existsSync(join(root, ".env"))) args.push("--env-file", ".env");
  args.push(...extraArgs);

  const child = spawn(venvPy, args, { cwd: root, stdio: "inherit" });
  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, () => child.kill(sig));
  }
  child.on("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    process.exit(code ?? 1);
  });
} else {
  console.error("Usage: node run.mjs <install|dev> [...args]");
  process.exit(1);
}
