import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "tsup";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { VERSION } from "../src/cli.js";
import type { CollectionJson } from "../src/core/types.js";
import { ACTOR_ENV, SESSION_ENV, TASKS_DIRNAME } from "../src/core/types.js";
import { ExitCode } from "../src/errors.js";
import type { TaskSpec } from "./fixtures.js";
import { writeTree } from "./fixtures.js";

/**
 * The entry point as a child process. The in-process runner of the other
 * suites stubs the streams, so what only the bin can get wrong is checked
 * here: that a --json answer longer than a pipe's buffer reaches the reader
 * whole, that the exit code survives the way the process ends, and that a
 * wide tree is read within the descriptor limit of the process.
 */

/** The pipe buffer of macOS, where stdout to a pipe is asynchronous. */
const PIPE_BUFFER = 65_536;
/** The default soft descriptor limit of a macOS process. */
const DESCRIPTORS = 256;
/**
 * Tasks enough for `list --json` to pass the pipe buffer several times over,
 * and for a log read per task at once to pass the descriptor limit.
 */
const WIDE = 600;

let root: string;
let outDir: string;
let bin: string;
let project: string;

interface BinResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

function collect(stream: NodeJS.ReadableStream): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

/**
 * Run the bin with stdout and stderr piped, as a harness captures them. With
 * `descriptors`, the process runs under that hard limit of open files, set
 * by the shell before it starts.
 */
async function runBin(
  args: string[],
  options: {
    descriptors?: number;
    env?: Record<string, string | undefined>;
  } = {},
): Promise<BinResult> {
  const env = {
    ...process.env,
    [ACTOR_ENV]: "tester",
    [SESSION_ENV]: undefined,
    ...options.env,
  };
  const [command, argv]: [string, string[]] =
    options.descriptors === undefined
      ? [process.execPath, [bin, ...args]]
      : [
          "/bin/sh",
          [
            "-c",
            `ulimit -n ${options.descriptors} && exec "$0" "$@"`,
            process.execPath,
            bin,
            ...args,
          ],
        ];
  const child = spawn(command, argv, {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const [stdout, stderr, code] = await Promise.all([
    collect(child.stdout),
    collect(child.stderr),
    new Promise<number | null>((resolve, reject) => {
      child.on("error", reject);
      child.on("close", (exitCode) => resolve(exitCode));
    }),
  ]);
  return { code, stdout, stderr };
}

function collectionOf(result: BinResult): CollectionJson {
  expect(result.stderr).toBe("");
  expect(result.code).toBe(ExitCode.Success);
  return JSON.parse(result.stdout) as CollectionJson;
}

beforeAll(async () => {
  root = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), "agent-tasks-bin-")),
  );
  // The bundle as `tsup.config.ts` ships it, dependencies external, so it
  // is built under the package's node_modules, where they resolve from.
  const cache = fileURLToPath(
    new URL("../node_modules/.cache/", import.meta.url),
  );
  await fs.mkdir(cache, { recursive: true });
  outDir = await fs.mkdtemp(path.join(cache, "tasks-bin-"));
  await build({
    entry: [fileURLToPath(new URL("../src/index.ts", import.meta.url))],
    tsconfig: fileURLToPath(new URL("../tsconfig.json", import.meta.url)),
    outDir,
    format: ["esm"],
    target: "node20",
    platform: "node",
    define: { __PKG_VERSION__: JSON.stringify(VERSION) },
    config: false,
    clean: false,
    sourcemap: false,
    silent: true,
  });
  bin = path.join(outDir, "index.js");

  project = path.join(root, "repo");
  const tasks: Record<string, TaskSpec> = {};
  for (let i = 0; i < WIDE; i += 1) {
    tasks[`item-${i}`] = { log: "## 2026-01-01T00:00:00Z tester\nnew: TODO\n" };
  }
  await writeTree(path.join(project, TASKS_DIRNAME), { tasks });
}, 60_000);

afterAll(async () => {
  await fs.rm(root, { recursive: true, force: true });
  await fs.rm(outDir, { recursive: true, force: true });
});

describe("the bin", () => {
  it("delivers a --json answer longer than the pipe buffer whole", async () => {
    const result = await runBin(["-C", project, "list", "--json"]);
    expect(Buffer.byteLength(result.stdout)).toBeGreaterThan(PIPE_BUFFER);
    const collection = collectionOf(result);
    expect(collection.count).toBe(WIDE);
    expect(collection.tasks).toHaveLength(WIDE);
  });

  it("exits with the error's code, the envelope on stderr alone", async () => {
    const result = await runBin(["-C", project, "show", "nope", "--json"]);
    expect(result.code).toBe(ExitCode.NotFound);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it.skipIf(process.platform === "win32")(
    "reads a wide tree within the default descriptor limit",
    async () => {
      const result = await runBin(["-C", project, "ready", "--json"], {
        descriptors: DESCRIPTORS,
      });
      expect(collectionOf(result).count).toBe(WIDE);
    },
  );

  it.skipIf(process.platform === "win32")(
    "keeps what an editor prints out of a piped stdout",
    async () => {
      const tree = path.join(root, "edit-repo");
      await writeTree(path.join(tree, TASKS_DIRNAME), { tasks: { a: {} } });
      // An editor that draws on its stdout, as a terminal editor does.
      const script = path.join(root, "noisy-editor.sh");
      await fs.writeFile(
        script,
        '#!/bin/sh\necho "editor screen"\nprintf "# Edited\\n" > "$1"\n',
      );
      const env = { VISUAL: `sh ${script}`, EDITOR: undefined };
      const runs: string[][] = [
        ["edit", "a"],
        ["new", "b", "Made here", "--edit"],
        ["state", "a", "--edit"],
      ];
      for (const args of runs) {
        const result = await runBin(["-C", tree, ...args, "--json"], { env });
        const what = args.join(" ");
        expect(result.code, what).toBe(ExitCode.Success);
        // One document on stdout; the editor's screen went to stderr.
        expect(() => JSON.parse(result.stdout) as unknown, what).not.toThrow();
        expect(result.stdout, what).not.toContain("editor screen");
        expect(result.stderr, what).toBe("editor screen\n");
      }
    },
  );
});

/* ------------------------------------------------------------------------ */
/* Completion scripts, in the shells they are written for                   */
/* ------------------------------------------------------------------------ */

/** True when `shell` can be run here; a shell that is absent is skipped. */
function hasShell(shell: string): boolean {
  return spawnSync(shell, ["-c", "exit 0"], { stdio: "ignore" }).status === 0;
}

/**
 * Run `script` in `shell` with a `tasks` command on PATH that is this bin,
 * from inside a small tree, as a person's shell would.
 */
async function inShell(
  shell: string,
  flags: string[],
  script: string,
): Promise<BinResult> {
  const binDir = path.join(root, "path");
  await fs.mkdir(binDir, { recursive: true });
  await fs.writeFile(
    path.join(binDir, "tasks"),
    `#!/bin/sh\nexec "${process.execPath}" "${bin}" "$@"\n`,
    { mode: 0o755 },
  );
  const tree = path.join(root, "shell-repo");
  await writeTree(path.join(tree, TASKS_DIRNAME), {
    actors: { alice: null, agent: null, "dana@example.com": null },
    tasks: {
      "ops/payments/refund-round": {},
      "ops/payments/chargeback": {},
      "ops/ledger/close": { status: "DONE" },
    },
  });
  const child = spawn(shell, [...flags, "-c", script], {
    cwd: tree,
    env: {
      ...process.env,
      PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ""}`,
      [ACTOR_ENV]: "alice",
      [SESSION_ENV]: undefined,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const [stdout, stderr, code] = await Promise.all([
    collect(child.stdout),
    collect(child.stderr),
    new Promise<number | null>((resolve, reject) => {
      child.on("error", reject);
      child.on("close", (exitCode) => resolve(exitCode));
    }),
  ]);
  return { code, stdout, stderr };
}

describe("the completion scripts", () => {
  it("prints each script whole, ending with a newline, and the candidates fast enough to use", async () => {
    for (const shell of ["zsh", "bash", "fish"]) {
      const script = await runBin(["completion", shell]);
      expect(script.code, shell).toBe(ExitCode.Success);
      expect(script.stderr, shell).toBe("");
      expect(script.stdout.endsWith("\n"), shell).toBe(true);
      expect(script.stdout, shell).toContain("tasks completion candidates --");
    }
    // The ids of a 600-task tree, in one call a Tab can wait for.
    const started = Date.now();
    const ids = await runBin([
      "-C",
      project,
      "completion",
      "candidates",
      "--",
      "show",
      "item-59",
    ]);
    expect(ids.stdout.trimEnd().split("\n")).toEqual([
      "item-59",
      ...Array.from({ length: 10 }, (_, i) => `item-59${i}`),
    ]);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it.skipIf(!hasShell("bash"))(
    "bash: loads without an error and completes ids, last names, groups and actors",
    async () => {
      const result = await inShell(
        "bash",
        ["--norc", "--noprofile"],
        [
          "set -u",
          'eval "$(tasks completion bash)"',
          "complete -p tasks",
          't() { COMP_LINE="$1"; COMP_POINT=${#COMP_LINE}; _tasks; printf "[%s]" "${COMPREPLY[@]}"; echo; }',
          "t 'tasks sho'",
          "t 'tasks show ch'",
          "t 'tasks show ops/payments/r'",
          "t 'tasks reopen '",
          "t 'tasks new ops/p'",
          "t 'tasks assign chargeback a'",
          "t 'tasks priority chargeback '",
          "t 'tasks list --wa'",
          "t 'tasks assign chargeback da'",
          "t 'tasks assign chargeback dana@ex'",
        ].join("\n"),
      );
      expect(result.stderr).toBe("");
      expect(result.code).toBe(0);
      expect(result.stdout.trimEnd().split("\n")).toEqual([
        "complete -o nospace -F _tasks tasks",
        "[show ]",
        "[chargeback ]",
        "[ops/payments/refund-round ]",
        "[ops/ledger/close ]",
        // A group is typed on from: no space after it.
        "[ops/payments/][ops/payments/chargeback/][ops/payments/refund-round/]",
        "[alice ][agent ]",
        "[urgent ][high ][normal ][low ]",
        "[--waiting ]",
        "[dana@example.com ]",
        // '@' breaks a word for readline, which replaces the word from it on.
        "[@example.com ]",
      ]);
    },
  );

  it.skipIf(!hasShell("bash"))(
    "bash: completes after an alias without repeating it, and a directory for -C",
    async () => {
      const result = await inShell(
        "bash",
        ["--norc", "--noprofile"],
        [
          'eval "$(tasks completion bash)"',
          "printf 'projects:\\n  api: ../repo\\n' >> .tasks/config.yml",
          't() { COMP_LINE="$1"; COMP_POINT=${#COMP_LINE}; _tasks; printf "[%s]" "${COMPREPLY[@]}"; echo; }',
          "t 'tasks show ap'",
          "t 'tasks show api:item-59'",
          "mkdir -p sub/dir && t 'tasks -C su'",
        ].join("\n"),
      );
      expect(result.stderr).toBe("");
      const lines = result.stdout.trimEnd().split("\n");
      expect(lines[0]).toBe("[api:]");
      // Readline replaces what follows the colon: the alias is not repeated.
      expect(lines[1]).toContain("[item-59 ][item-590 ]");
      expect(lines[1]).not.toContain("api:");
      expect(lines[2]).toBe("[sub/]");
    },
  );

  it.skipIf(!hasShell("zsh"))(
    "zsh: loads without an error, registers itself and hands the candidates to compadd",
    async () => {
      const result = await inShell(
        "zsh",
        ["-f"],
        [
          "autoload -Uz compinit && compinit -u -D",
          "source <(tasks completion zsh)",
          "print -r -- ${_comps[tasks]}",
          // Stand-ins for the completion builtins, which only run in a widget.
          'compadd() { print -r -- "compadd $*" }',
          '_files() { print -r -- "_files $*" }',
          't() { words=("$@"); CURRENT=${#words}; _tasks }',
          "t tasks show ch",
          "t tasks new ops/p",
          "t tasks -C ''",
        ].join("\n"),
      );
      expect(result.stderr).toBe("");
      expect(result.code).toBe(0);
      expect(result.stdout.trimEnd().split("\n")).toEqual([
        "_tasks",
        "compadd -V tasks -l -d disp -- chargeback",
        "compadd -V tasks -l -S  -d open_disp -- ops/payments/ ops/payments/chargeback/ ops/payments/refund-round/",
        "_files -/",
      ]);
    },
  );

  it.skipIf(!hasShell("fish"))(
    "fish: loads without an error and completes ids, last names, groups, actors and aliases",
    async () => {
      const result = await inShell(
        "fish",
        ["--no-config"],
        [
          "tasks completion fish | source",
          // The values fish would offer, in its order, without descriptions.
          "function t; complete -C \"$argv[1]\" | string replace -r '\\t.*' '' | string join '|'; end",
          "t 'tasks show ch'",
          "t 'tasks show ops/payments/r'",
          "t 'tasks reopen '",
          "t 'tasks new ops/p'",
          "t 'tasks assign chargeback a'",
          "t 'tasks assign chargeback dana@ex'",
          "t 'tasks priority chargeback '",
          "t 'tasks list --wa'",
          "mkdir -p sub/dir; t 'tasks -C su'",
          "printf 'projects:\\n  api: ../repo\\n' >> .tasks/config.yml",
          "t 'tasks show ap'",
          "t 'tasks show api:item-59' | string replace -r '\\|.*' ''",
          // A description rides behind a tab, as fish reads it.
          "complete -C 'tasks sho'",
        ].join("\n"),
      );
      expect(result.stderr).toBe("");
      expect(result.code).toBe(0);
      expect(result.stdout.trimEnd().split("\n")).toEqual([
        "chargeback",
        "ops/payments/refund-round",
        "ops/ledger/close",
        "ops/payments/|ops/payments/chargeback/|ops/payments/refund-round/",
        "alice|agent",
        "dana@example.com",
        // The order the candidates were given in, not the alphabet's.
        "urgent|high|normal|low",
        "--waiting",
        "sub/",
        "api:",
        // Fish replaces the whole word, so the alias stays on the value.
        "api:item-59",
        "show\tone task: its fields and its definition",
      ]);
    },
  );
});
