/** Piston API proxy + egyszerű nyelv aliasok */

const RUN_TIMEOUT = Number(process.env.RUN_TIMEOUT_MS ?? "10000");
const COMPILE_TIMEOUT = Number(process.env.COMPILE_TIMEOUT_MS ?? "10000");

type PistonExecutePayload = {
  language: string;
  version: string;
  files: Array<{ name?: string; content: string; encoding?: string }>;
  stdin?: string;
  args?: string[];
  compile_timeout?: number;
  run_timeout?: number;
  compile_memory_limit?: number;
  run_memory_limit?: number;
};

const SIMPLE_LANG: Record<
  string,
  { language: string; mainFile: string }
> = {
  python: { language: "python", mainFile: "main.py" },
  py: { language: "python", mainFile: "main.py" },
  javascript: { language: "javascript", mainFile: "main.js" },
  js: { language: "javascript", mainFile: "main.js" },
  csharp: { language: "csharp", mainFile: "Program.cs" },
  cs: { language: "csharp", mainFile: "Program.cs" },
  php: { language: "php", mainFile: "index.php" },
  cpp: { language: "c++", mainFile: "main.cpp" },
  "c++": { language: "c++", mainFile: "main.cpp" },
};

export type SimpleRunInput = {
  language: string;
  code: string;
  stdin?: string;
  version?: string;
  /** Többfájl (opcionális); az első a „main” mellett kerül a files tömb elejére */
  files?: Array<{ name: string; content: string }>;
};

export function buildSimpleRunBody(input: SimpleRunInput): PistonExecutePayload {
  const lang = String(input.language ?? "").toLowerCase().trim();
  const spec = SIMPLE_LANG[lang];
  if (!spec) {
    throw new Error(
      `Unsupported language "${input.language}". Use: python|py, javascript|js, csharp|cs, php, cpp|c++`,
    );
  }
  const version = input.version?.trim() ? input.version.trim() : "*";
  const main = { name: spec.mainFile, content: String(input.code ?? "") };
  const extra = (input.files ?? []).map((f) => ({ name: f.name, content: f.content }));
  const files = [main, ...extra];
  return {
    language: spec.language,
    version,
    files,
    stdin: input.stdin ?? "",
    run_timeout: RUN_TIMEOUT,
    compile_timeout: COMPILE_TIMEOUT,
  };
}

export async function forwardRuntimes(
  pistonBase: string,
): Promise<{ status: number; body: string }> {
  const url = `${pistonBase}/api/v2/runtimes`;
  const r = await fetch(url, { method: "GET" });
  const body = await r.text();
  return { status: r.status, body };
}

export async function forwardExecute(
  pistonBase: string,
  payload: unknown,
): Promise<{ status: number; body: string }> {
  const url = `${pistonBase}/api/v2/execute`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await r.text();
  return { status: r.status, body };
}
