import { createInterface } from "node:readline/promises";
import prompts from "prompts";

import { KnownError } from "./errors";

interface SelectChoice {
  value: string;
  title: string;
}

interface SecretOptions {
  invisible?: boolean; // false by default
}

interface PasswordOptions {
  confirmation?: boolean; // true by default
}

class OperationAbortedError extends KnownError {
  constructor() {
    super("Operation was aborted by the user");
  }
}

class PasswordConfirmationMismatchError extends KnownError {
  constructor() {
    super("Password confirmation does not match the password. Aborting...");
  }
}

const DEFAULT_PROMPTS_OPTIONS = {
  onCancel() {
    throw new OperationAbortedError();
  },
};

async function toggle(message: string) {
  const { isConfirmed } = await prompts({
    type: "toggle",
    name: "isConfirmed",
    message,
    active: "yes",
    inactive: "no",
  });
  return Boolean(isConfirmed);
}

async function confirmOrAbort(message?: string) {
  const isConfirmed = await toggle(message ?? "Confirm?");
  if (!isConfirmed) {
    throw new OperationAbortedError();
  }
}

/** A stray Enter must not send to a live network, so the user types the expected value */
async function confirmByTypingOrAbort(message: string, expected: string) {
  const answer = await text(`${message}\n  Type "${expected}" to confirm:`);
  if (answer.trim() !== expected) {
    throw new OperationAbortedError();
  }
}

async function confirm(message?: string) {
  return toggle(message ?? "Confirm?");
}

async function select(message: string, choices: SelectChoice[]) {
  const { value } = await prompts(
    {
      name: "value",
      type: "select",
      message,
      choices,
    },
    DEFAULT_PROMPTS_OPTIONS,
  );
  return value;
}

async function secret(message: string, options?: SecretOptions): Promise<string> {
  const { value } = await prompts(
    {
      name: "value",
      message,
      type: options?.invisible === true ? "invisible" : "password",
    },
    DEFAULT_PROMPTS_OPTIONS,
  );
  return value;
}

async function password(message: string, options: PasswordOptions): Promise<string> {
  const password = await secret(message, {
    invisible: true,
  });

  if (options.confirmation ?? true) {
    const confirmation = await secret("Confirm the password:", {
      invisible: true,
    });
    if (password !== confirmation) {
      throw new PasswordConfirmationMismatchError();
    }
  }

  return password;
}

async function text(message: string): Promise<string> {
  const { value } = await prompts({ name: "value", type: "text", message }, DEFAULT_PROMPTS_OPTIONS);
  return String(value ?? "");
}

/** Prints `initial` as an editable line: Enter sends it as is or edited. Without a terminal returns `initial`. */
async function editable(message: string, initial: string): Promise<string> {
  console.log(message);
  if (!process.stdin.isTTY) {
    console.log(initial);
    return initial;
  }
  const lineReader = createInterface({ input: process.stdin, output: process.stdout });
  const abort = new AbortController();
  lineReader.on("SIGINT", () => abort.abort());
  lineReader.on("close", () => abort.abort());
  try {
    for (;;) {
      const answer = lineReader.question("", { signal: abort.signal });
      lineReader.write(initial);
      const value = (await answer).trim();
      if (value) {
        return value;
      }
    }
  } catch (error) {
    if (abort.signal.aborted) {
      throw new OperationAbortedError();
    }
    throw error;
  } finally {
    lineReader.close();
  }
}

export default {
  text,
  editable,
  secret,
  select,
  confirm,
  confirmOrAbort,
  confirmByTypingOrAbort,
  password,
};
