import type { StdioOptions } from "node:child_process";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { TaskError, isTaskError } from "../errors.js";

/**
 * Editing a file of a task in the caller's own editor: what `state --edit`,
 * `tasks edit` and `new --edit` share. The editor works on a copy outside the
 * tree, with no lock held, since an editing session can last minutes; the
 * command that asked for it writes the result back under the lock and
 * refuses when the original changed meanwhile.
 */

/** What is being edited, for the copy's name and the messages. */
export interface EditTarget {
  /** The name of the copy the editor opens; editors read its extension. */
  filename: string;
  /** How a message names the file that was not written: `state.md`. */
  what: string;
  /** What to say when no editor is configured. */
  noEditor: string;
}

/**
 * The caller's editor: `VISUAL`, then `EDITOR`; an empty variable counts as
 * unset. Without one it is a usage error, which a command that writes before
 * it opens the editor asks for first, so that it refuses with nothing written.
 */
export function requireEditor(target: EditTarget): string {
  for (const name of ["VISUAL", "EDITOR"]) {
    const value = process.env[name];
    if (value !== undefined && value.trim() !== "") return value;
  }
  throw TaskError.usage(target.noEditor, { variables: ["VISUAL", "EDITOR"] });
}

/**
 * Run the editor on `file` with the terminal handed over, and resolve with
 * how it ended. The variable is a shell command line (`code --wait` works),
 * so it runs through the shell with the file as its argument, as git does.
 *
 * Stdout is the command's answer, under `--json` one document and nothing
 * else. When it is not a terminal (`tasks edit x --json | jq`), the editor
 * draws on stderr instead of into the reader's pipe.
 */
function runEditor(
  editor: string,
  file: string,
): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  const stdio: StdioOptions = [
    "inherit",
    process.stdout.isTTY ? "inherit" : process.stderr,
    "inherit",
  ];
  return new Promise((resolve, reject) => {
    const child =
      process.platform === "win32"
        ? spawn(`${editor} "${file}"`, { shell: true, stdio })
        : spawn("/bin/sh", ["-c", `${editor} "$@"`, editor, file], { stdio });
    child.once("error", reject);
    child.once("exit", (code, signal) => resolve({ code, signal }));
  });
}

export interface Edited {
  content: string;
  /** The editor's copy, kept when the write is refused so no text is lost. */
  file: string;
  dir: string;
}

/**
 * Open a copy of `initial` in the caller's editor, outside the tree lock,
 * and return what it saved. A non-zero exit is the person's way to abandon
 * the edit: nothing is written.
 */
export async function editInEditor(
  initial: string,
  target: EditTarget,
): Promise<Edited> {
  const editor = requireEditor(target);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "tasks-edit-"));
  const file = path.join(dir, target.filename);
  try {
    await fs.writeFile(file, initial, "utf8");
    const { code, signal } = await runEditor(editor, file);
    if (code !== 0) {
      const how =
        code === null
          ? `was terminated by ${signal ?? "a signal"}`
          : `exited with code ${code}`;
      throw TaskError.conflict(
        `The editor ${how}; ${target.what} was not written.`,
        { kind: "editor", editor, code, signal },
      );
    }
    return { content: await fs.readFile(file, "utf8"), file, dir };
  } catch (err) {
    await discardEdit(dir);
    throw err;
  }
}

/** Remove the editor's copy: the edit was written, or abandoned. */
export async function discardEdit(dir: string): Promise<void> {
  await fs.rm(dir, { recursive: true, force: true });
}

/** A refused write, naming where the edited text was kept. */
export function keptEdit(err: unknown, file: string): unknown {
  if (!isTaskError(err)) return err;
  return new TaskError(
    err.code,
    `${err.message} Your edit is kept at ${file}.`,
    { ...err.details, kept: file },
  );
}
