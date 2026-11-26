import { afterEach, describe, expect, it } from "vitest";

import { ExitCode } from "../src/errors.js";
import { colorEnabled } from "../src/output.js";
import type { Sandbox } from "./helpers.js";
import { PLAIN_TERMINAL_ENV, asTerminal, treeSandbox } from "./helpers.js";

let sandbox: Sandbox;

afterEach(async () => {
  await sandbox?.cleanup();
});

const ESC = String.fromCharCode(27);

function coloured(text: string): boolean {
  return text.includes(`${ESC}[`);
}

/* ------------------------------------------------------------------------ */
/* Which stream is coloured                                                 */
/* ------------------------------------------------------------------------ */

describe("colorEnabled", () => {
  const terminal = { isTTY: true };
  const pipe = { isTTY: false };
  const env = { TERM: "xterm-256color" };

  it("colours a terminal and nothing else", () => {
    expect(colorEnabled(terminal, env, [], "darwin")).toBe(true);
    expect(colorEnabled(pipe, env, [], "darwin")).toBe(false);
    expect(colorEnabled({}, env, [], "darwin")).toBe(false);
  });

  it("is turned off by NO_COLOR and by a dumb terminal", () => {
    expect(
      colorEnabled(terminal, { ...env, NO_COLOR: "1" }, [], "darwin"),
    ).toBe(false);
    expect(colorEnabled(terminal, { TERM: "dumb" }, [], "darwin")).toBe(false);
  });

  it("is turned on by FORCE_COLOR, and NO_COLOR wins over it", () => {
    expect(colorEnabled(pipe, { FORCE_COLOR: "1" }, [], "darwin")).toBe(true);
    expect(
      colorEnabled(pipe, { FORCE_COLOR: "1", NO_COLOR: "1" }, [], "darwin"),
    ).toBe(false);
  });
});

describe("colour per stream", () => {
  async function overviewAndError(
    terminal: { stdout?: boolean; stderr?: boolean },
    env: Record<string, string | undefined> = {},
  ): Promise<{ overview: string; error: string }> {
    sandbox = await treeSandbox({ tasks: { one: {}, two: {} } });
    return asTerminal(terminal, async () => {
      const options = { env: { ...PLAIN_TERMINAL_ENV, ...env } };
      const listed = await sandbox.runWith(options, "list");
      expect(listed.code).toBe(ExitCode.Success);
      const missing = await sandbox.runWith(options, "show", "nope");
      expect(missing.code).toBe(ExitCode.NotFound);
      return { overview: listed.stdout, error: missing.stderr };
    });
  }

  it("colours both streams when both are terminals", async () => {
    const { overview, error } = await overviewAndError({
      stdout: true,
      stderr: true,
    });
    expect(coloured(overview)).toBe(true);
    expect(coloured(error)).toBe(true);
  });

  it("leaves an error plain when stderr is redirected and stdout is a terminal", async () => {
    const { overview, error } = await overviewAndError({ stdout: true });
    expect(coloured(overview)).toBe(true);
    expect(coloured(error)).toBe(false);
    expect(error).toContain("✗ No task matches");
  });

  it("leaves the output plain when stdout is a pipe and stderr is a terminal", async () => {
    const { overview, error } = await overviewAndError({ stderr: true });
    expect(coloured(overview)).toBe(false);
    expect(coloured(error)).toBe(true);
  });

  it("writes no codes into a pipe", async () => {
    const { overview, error } = await overviewAndError({});
    expect(coloured(overview)).toBe(false);
    expect(coloured(error)).toBe(false);
  });

  it("writes no codes under NO_COLOR or TERM=dumb, terminal or not", async () => {
    for (const env of [{ NO_COLOR: "1" }, { TERM: "dumb" }]) {
      const { overview, error } = await overviewAndError(
        { stdout: true, stderr: true },
        env,
      );
      expect(coloured(overview), JSON.stringify(env)).toBe(false);
      expect(coloured(error), JSON.stringify(env)).toBe(false);
      await sandbox.cleanup();
    }
  });

  it("colours a pipe under FORCE_COLOR", async () => {
    const { overview, error } = await overviewAndError(
      {},
      { FORCE_COLOR: "1" },
    );
    expect(coloured(overview)).toBe(true);
    expect(coloured(error)).toBe(true);
  });

  it("writes no codes under --json, on either stream", async () => {
    sandbox = await treeSandbox({ tasks: { one: {} } });
    await asTerminal({ stdout: true, stderr: true }, async () => {
      const options = { env: PLAIN_TERMINAL_ENV };
      const listed = await sandbox.runWith(options, "list", "--json");
      const missing = await sandbox.runWith(options, "show", "nope", "--json");
      expect(coloured(listed.stdout)).toBe(false);
      expect(coloured(missing.stderr)).toBe(false);
    });
  });

  it("colours a warning by stderr, not by stdout", async () => {
    sandbox = await treeSandbox({
      actors: { alice: null },
      tasks: { one: {} },
    });
    const warned = await asTerminal({ stdout: true }, () =>
      sandbox.runWith({ env: PLAIN_TERMINAL_ENV }, "list"),
    );
    expect(warned.stderr).toContain("! actor tester is not listed");
    expect(coloured(warned.stderr)).toBe(false);
    expect(coloured(warned.stdout)).toBe(true);
  });
});
