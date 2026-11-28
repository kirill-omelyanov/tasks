import { TaskError } from "../errors.js";
import { CUSTOM_FIELD_PATTERN } from "./config.js";
import { FRONTMATTER_KEYS } from "./types.js";

/**
 * A project's own frontmatter keys, as `set`, `unset` and `list --where`
 * name them: a key the convention does not define, spelt as `custom_fields`
 * entries are. The CLI writes one only when a caller asks for it by name,
 * and never reads meaning into it.
 */

/** Who writes each defined field: what a refusal to `set` it names. */
const WRITTEN_BY: Readonly<Record<string, string>> = {
  status: "the transitions (claim, pause, done, …)",
  priority: "tasks priority",
  depends_on: "tasks dep",
  finishes_after: "tasks after",
  assignee: "tasks assign and tasks unassign",
};

/** The command line's name for what is checking a key. */
export type OwnKeyUse = "set" | "unset" | "--where";

function isDefinedField(key: string): boolean {
  return (FRONTMATTER_KEYS as readonly string[]).includes(key);
}

/** Why a defined field is not a key `use` takes. */
function definedFieldText(key: string, use: OwnKeyUse): string {
  if (use === "--where") {
    return `${key} is a field the convention defines; --where asks for the project's own keys (custom_fields). The situation flags, --priority and the time bounds filter by the defined fields.`;
  }
  const writer = WRITTEN_BY[key];
  const how =
    writer === undefined
      ? "the CLI maintains it"
      : `it is written by ${writer}`;
  return `${key} is a field the convention defines, not a key of the project's own: ${how}. ${use} writes only the project's own keys.`;
}

/**
 * Refuse a name that cannot be a key of the project's own: one that does not
 * match the pattern of `custom_fields` entries, or a defined field.
 */
export function assertOwnKeyName(key: string, use: OwnKeyUse): void {
  if (isDefinedField(key)) {
    throw TaskError.usage(definedFieldText(key, use), {
      key,
      field: key,
      writer: WRITTEN_BY[key] ?? null,
    });
  }
  if (!CUSTOM_FIELD_PATTERN.test(key)) {
    throw TaskError.usage(
      `${JSON.stringify(key)} is not a key name for ${use}: letters, digits, _ and -, starting with a letter or _.`,
      { key, pattern: CUSTOM_FIELD_PATTERN.source },
    );
  }
}

/**
 * A scalar as text, for `--where`: a string as it is, a number or a boolean
 * as YAML writes it, `null` as `null`; `null` for a list or a mapping, which
 * has no single text and matches only the form without a value.
 */
export function ownValueText(value: unknown): string | null {
  if (value === null) return "null";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return null;
}

/** A value `set` will not replace: a list or a mapping, a hand edit. */
export function isCollection(value: unknown): boolean {
  return typeof value === "object" && value !== null;
}
