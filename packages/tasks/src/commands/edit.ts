import path from "node:path";

import { Command } from "commander";

import type { CommandContext } from "../context.js";
import { openContext } from "../context.js";
import type { Authorization } from "../core/archive.js";
import {
  addressTree,
  authorize,
  derivedTaskJson,
  displayPath,
} from "../core/archive.js";
import { normalizeBody } from "../core/frontmatter.js";
import { withMutation } from "../core/mutate.js";
import type { LoadedTree } from "../core/projects.js";
import type { Task } from "../core/task.js";
import { findTask, resolveTaskArg, writeTask } from "../core/tree.js";
import { TASK_FILENAME } from "../core/types.js";
import {
  appendLogEntry,
  forcedSuffix,
  logEntryFor,
  passedOverLine,
} from "../core/workspace.js";
import { TaskError } from "../errors.js";
import { emitTaskJson, ui, writeOut } from "../output.js";
import type { EditTarget } from "./editor.js";
import { discardEdit, editInEditor, keptEdit } from "./editor.js";
import { FIELDS_FLAG, FIELDS_HELP } from "./options.js";
import { TASK_ARGUMENT_HELP } from "./show.js";

/**
 * `tasks edit <task>`: the body of `task.md` in the caller's editor. The
 * body is the author's, and this is the one way the CLI writes a body a
 * person composed: the frontmatter is not what is edited (its fields change
 * through their commands), and comes back in canonical form with `updated`
 * stamped, as after any write of the file.
 */

/** The copy of a body the editor opens, and what its messages say. */
export const BODY_EDIT: EditTarget = {
  filename: TASK_FILENAME,
  what: "the body of task.md",
  noEditor:
    "An editor is needed to edit a task's body: set VISUAL or EDITOR to the command that opens yours (EDITOR=nano, VISUAL='code --wait').",
};

interface EditOptions {
  force?: boolean;
  json?: boolean;
}

export interface BodyWrite {
  /** The task's id inside its tree. */
  id: string;
  /** The id as output names it. */
  shown: string;
  /** Absolute path of `task.md`. */
  file: string;
}

/**
 * Refuse an edit that leaves nothing: the body is the task's definition, and
 * an empty file is how an editor reports a person who gave up.
 */
export function editedBody(content: string): string {
  const body = normalizeBody(content);
  if (body === "") {
    throw TaskError.usage(
      "Refusing to write an empty body: it is the task's definition. Nothing was written.",
      { bytes: Buffer.byteLength(content, "utf8") },
    );
  }
  return body;
}

/** What a write that went past a claim, or needed force, records of it. */
function passedOver(authorization: Authorization): string | null {
  const claim = authorization.superseded;
  return claim === null
    ? null
    : passedOverLine(
        claim.claimant,
        claim.session,
        claim.liveness,
        claim.last_seen,
      );
}

/** The task an editor was opened for: its tree, and its id there. */
export interface EditedTask {
  load: LoadedTree;
  /** The id the argument resolved to before the editor opened. */
  id: string;
}

/**
 * The task an editor was opened for, as `load` holds it now: looked up by
 * the id the argument resolved to, exactly, never by the argument again (a
 * task that came to match it meanwhile is another task). One that is gone
 * (deleted, moved, archived) is not found.
 */
export function editedTask(
  context: CommandContext,
  load: LoadedTree,
  id: string,
): Task {
  return findTask(load.tree, id, (value) =>
    context.projects.qualify(load, value),
  );
}

/**
 * Replace the task's body with `body`, under the lock, when the body is
 * still the `basis` the editor started from: a writer that changed it
 * meanwhile (a `note`, another edit, a hand edit) is never overwritten.
 *
 * `authorized` is the write of a task's own creator in `new --edit`, part
 * of creating it. Any other edit passes the rules of every write to a task;
 * one that only `--force` let through, or that went past a claim, is logged,
 * since a force is always recorded. An ordinary edit leaves no entry: the
 * log is what happened to the task, and its definition is read from the
 * file.
 */
export async function writeBody(
  context: CommandContext,
  target: EditedTask,
  body: string,
  basis: string,
  options: { force?: boolean; authorized?: boolean } = {},
): Promise<BodyWrite> {
  return withMutation(context, target.load, async (fresh) => {
    const task = editedTask(context, fresh.load, target.id);
    const shown = context.projects.qualify(fresh.load, task.id);
    const authorization =
      options.authorized === true
        ? null
        : await authorize(fresh.tree, task, context.identity, {
            force: options.force,
            label: shown,
            command: "edit",
          });
    if (task.body !== basis) {
      throw TaskError.conflict(
        `${shown}: the body of task.md changed while it was being edited; nothing was written.`,
        { id: shown, kind: "body-changed" },
      );
    }
    await writeTask({
      ...task,
      frontmatter: { ...task.frontmatter, updated: fresh.now },
      body,
    });
    if (
      authorization !== null &&
      (authorization.forced || authorization.superseded !== null)
    ) {
      await appendLogEntry(
        task.dir,
        logEntryFor(context.identity, fresh.now, [
          `edit${forcedSuffix(authorization.forced)}`,
          passedOver(authorization),
        ]),
      );
    }
    return { id: task.id, shown, file: path.join(task.dir, TASK_FILENAME) };
  });
}

export function editCommand(): Command {
  return new Command("edit")
    .summary("edit a task's body in your editor")
    .description(
      "open the body of a task's task.md, its definition, in $VISUAL / $EDITOR\n" +
        "and write back what the editor saved; the frontmatter is not edited (its\n" +
        "fields change through their commands) and no transition is made",
    )
    .argument("<task>", TASK_ARGUMENT_HELP)
    .option(
      "--force",
      "override authorization (another session's live claim, an assignee); logged as forced",
    )
    .option("--json", "emit machine-readable JSON")
    .option(FIELDS_FLAG, FIELDS_HELP)
    .exitOverride()
    .action(async (arg: string, options: EditOptions, command: Command) => {
      const context = await openContext(command);
      const addressed = await addressTree(context, arg);

      // Fail before opening an editor when the write would be refused
      // anyway; the lock re-checks all of it.
      const task = resolveTaskArg(addressed.load.tree, addressed.path);
      const shown = context.projects.qualify(addressed.load, task.id);
      await authorize(addressed.load.tree, task, context.identity, {
        force: options.force,
        label: shown,
        command: "edit",
      });

      const basis = task.body;
      const edited = await editInEditor(`${basis}\n`, BODY_EDIT, {
        json: context.json,
      });
      let body: string;
      try {
        body = editedBody(edited.content);
      } catch (err) {
        await discardEdit(edited.dir);
        throw err;
      }

      const changed = body !== basis;
      if (changed) {
        try {
          await writeBody(
            context,
            { load: addressed.load, id: task.id },
            body,
            basis,
            { force: options.force },
          );
        } catch (err) {
          // The editor's copy stays, so the person's text is never lost.
          throw keptEdit(err, edited.file);
        }
      }
      await discardEdit(edited.dir);

      // An unchanged save answers with the task as it is now: another
      // command may have changed it while the editor was open.
      if (!changed) {
        editedTask(
          context,
          await context.projects.reload(addressed.load),
          task.id,
        );
      }
      const json = await derivedTaskJson(context, addressed.load, task.id);
      if (context.json) {
        emitTaskJson(context, json);
        return;
      }
      writeOut(
        changed
          ? ui.success(
              `edit ${shown}: wrote the body of ${displayPath(path.join(json.path, TASK_FILENAME))}`,
            )
          : ui.info(`edit ${shown}: no change, nothing was written`),
      );
    });
}
