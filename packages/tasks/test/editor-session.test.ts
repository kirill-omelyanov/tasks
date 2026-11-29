import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { normalizeBody, safeParseTaskFile } from "../src/core/frontmatter.js";
import { taskBodyTemplate } from "../src/core/templates.js";
import type { TaskWithDerivedJson } from "../src/core/types.js";
import { TASKS_DIRNAME } from "../src/core/types.js";
import type { ChildResult } from "./built-bin.js";
import { buildBin, runDetached } from "./built-bin.js";
import type { TreeSpec } from "./fixtures.js";
import { writeTree } from "./fixtures.js";

/**
 * An editor that is open while other commands run: `tasks edit`, `new
 * --edit` and `state --edit` run as child processes, and the stand-in editor
 * runs the CLI itself before it saves, as a person's second terminal would.
 */

let bin: string;
let removeBin: () => Promise<void>;
let root: string | undefined;

beforeAll(async () => {
  ({ bin, remove: removeBin } = await buildBin());
}, 60_000);

afterAll(async () => {
  await removeBin();
});

afterEach(async () => {
  if (root !== undefined) await fs.rm(root, { recursive: true, force: true });
  root = undefined;
});

interface ErrorJson {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

/** A project holding `spec`, in a directory of its own. */
async function project(spec: TreeSpec): Promise<string> {
  root = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), "agent-tasks-editor-")),
  );
  const dir = path.join(root, "repo");
  await writeTree(path.join(dir, TASKS_DIRNAME), spec);
  return dir;
}

/**
 * The editor as a command line: it runs `tasks <args>` in `dir`, then saves
 * `content` (nothing, when it is `undefined`) and exits 0.
 */
async function editorRunning(
  dir: string,
  args: string[],
  content?: string,
): Promise<Record<string, string | undefined>> {
  const script = path.join(root!, "editor.sh");
  const quoted = args.map((arg) => `'${arg}'`).join(" ");
  const save = content === undefined ? "" : `printf '%s' '${content}' > "$1"\n`;
  await fs.writeFile(
    script,
    `#!/bin/sh\n(cd '${dir}' && '${process.execPath}' '${bin}' ${quoted}) >/dev/null 2>&1\n${save}`,
  );
  return { VISUAL: `sh ${script}`, EDITOR: undefined };
}

function bodyOf(source: string): string {
  const parsed = safeParseTaskFile(source);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.body;
}

function read(dir: string, relative: string): Promise<string> {
  return fs.readFile(path.join(dir, TASKS_DIRNAME, relative), "utf8");
}

function errorOf(result: ChildResult): ErrorJson["error"] {
  return (JSON.parse(result.stderr) as ErrorJson).error;
}

/** The body `tasks new <path> Same` scaffolds. */
const SAME = normalizeBody(taskBodyTemplate("Same", null));

describe("an editor open while other commands run", () => {
  it("edit writes to the task it opened, not to one that came to match the argument", async () => {
    const dir = await project({ tasks: { "p/x": { body: SAME } } });
    const env = await editorRunning(dir, ["new", "x", "Same"], "Changed body");
    const result = await runDetached(bin, dir, ["edit", "x", "--json"], env);
    expect(result.stderr).toBe("");
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ id: "p/x" });
    expect(bodyOf(await read(dir, "p/x/task.md"))).toBe("Changed body");
    // The task that appeared meanwhile is as `new` made it.
    expect(bodyOf(await read(dir, "x/task.md"))).toBe(SAME);
  });

  it("edit refuses a task deleted meanwhile as not found, writes nothing and keeps the edit", async () => {
    const dir = await project({
      tasks: { "p/x": { body: SAME }, "q/x": { body: SAME } },
    });
    const env = await editorRunning(dir, ["delete", "p/x"], "Changed body");
    const result = await runDetached(bin, dir, ["edit", "p/x", "--json"], env);
    expect(result.code).toBe(3);
    expect(result.stdout).toBe("");
    const error = errorOf(result);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.details).toMatchObject({ id: "p/x" });
    const kept = String(error.details?.kept);
    expect(error.message).toBe(`No task "p/x". Your edit is kept at ${kept}.`);
    expect(await fs.readFile(kept, "utf8")).toBe("Changed body");
    await fs.rm(path.dirname(kept), { recursive: true, force: true });
    expect(bodyOf(await read(dir, "q/x/task.md"))).toBe(SAME);
  });

  it("state --edit writes the resume point of the task it opened", async () => {
    const dir = await project({ tasks: { "p/x": {} } });
    const env = await editorRunning(dir, ["new", "x", "Other"], "## Next\n");
    const result = await runDetached(
      bin,
      dir,
      ["state", "x", "--edit", "--json"],
      env,
    );
    expect(result.stderr).toBe("");
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ id: "p/x" });
    expect(await read(dir, "p/x/state.md")).toBe("## Next\n");
    await expect(read(dir, "x/state.md")).rejects.toThrow();
  });

  it("an unchanged save answers with the task as it is once the editor has closed", async () => {
    const dir = await project({ tasks: { current: {} } });
    const before = await read(dir, "current/task.md");
    const env = await editorRunning(dir, ["priority", "current", "high"]);
    const edit = await runDetached(
      bin,
      dir,
      ["edit", "current", "--json"],
      env,
    );
    expect(edit.stderr).toBe("");
    expect(edit.code).toBe(0);
    expect(JSON.parse(edit.stdout)).toMatchObject({
      id: "current",
      priority: "high",
    });
    // The edit itself wrote nothing: the body is the one it opened.
    expect(bodyOf(await read(dir, "current/task.md"))).toBe(bodyOf(before));

    const created = await runDetached(
      bin,
      dir,
      ["new", "made", "Created", "--edit", "--json"],
      await editorRunning(dir, ["priority", "made", "high"]),
    );
    expect(created.stderr).toBe("");
    expect(created.code).toBe(0);
    expect(JSON.parse(created.stdout) as TaskWithDerivedJson).toMatchObject({
      id: "made",
      priority: "high",
    });
  });
});

/**
 * An editor that prints on both of its output streams, then saves `content`
 * and exits 0, or exits with `code`.
 */
async function printingEditor(options: {
  content?: string;
  code?: number;
}): Promise<Record<string, string | undefined>> {
  const script = path.join(root!, "printing.sh");
  const act =
    options.code !== undefined
      ? `exit ${options.code}`
      : `printf '%s' '${options.content ?? ""}' > "$1"`;
  await fs.writeFile(
    script,
    `#!/bin/sh\necho 'drawing on stdout'\necho 'drawing on stderr' >&2\n${act}\n`,
  );
  return { VISUAL: `sh ${script}`, EDITOR: undefined };
}

describe("an editor that prints, with no terminal to draw on", () => {
  it("leaves the error document on stderr alone when it fails, and carries what it printed", async () => {
    const dir = await project({ tasks: { z: {} } });
    const env = await printingEditor({ code: 1 });
    for (const args of [
      ["edit", "z", "--json"],
      ["state", "z", "--edit", "--json"],
    ]) {
      const result = await runDetached(bin, dir, args, env);
      expect(result.code).toBe(4);
      expect(result.stdout).toBe("");
      // Exactly one document: JSON.parse refuses anything around it.
      const error = errorOf(result);
      expect(error.details).toMatchObject({
        kind: "editor",
        code: 1,
        output: "drawing on stdout\ndrawing on stderr",
      });
      expect(error.message).toContain("It printed output");
    }
  });

  it("leaves the answer on stdout alone when it succeeds, and drops what it printed", async () => {
    const dir = await project({ tasks: { z: {} } });
    const env = await printingEditor({ content: "Changed body" });
    const edit = await runDetached(bin, dir, ["edit", "z", "--json"], env);
    expect(edit.code).toBe(0);
    expect(edit.stderr).toBe("");
    expect(JSON.parse(edit.stdout)).toMatchObject({ id: "z" });

    const state = await runDetached(
      bin,
      dir,
      ["state", "z", "--edit", "--json"],
      env,
    );
    expect(state.code).toBe(0);
    expect(state.stderr).toBe("");
    expect(JSON.parse(state.stdout)).toMatchObject({ id: "z" });
  });

  it("draws on stderr without --json, as before", async () => {
    const dir = await project({ tasks: { z: {} } });
    const result = await runDetached(
      bin,
      dir,
      ["edit", "z"],
      await printingEditor({ code: 1 }),
    );
    expect(result.code).toBe(4);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("drawing on stdout\ndrawing on stderr\n");
  });
});
