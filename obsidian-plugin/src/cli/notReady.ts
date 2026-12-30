// The one sentence every surface shows for an installed CLI that cannot run chat turns yet.

import type { CliBackend } from "./backends/types";

/** What the check found wrong, or how to sign in when it found nothing else. */
export function cliNotReadyText(backend: Pick<CliBackend, "label" | "signInHint">, probe: { problem?: string } | null | undefined): string {
  const hint = backend.signInHint;
  return probe?.problem ?? `${backend.label} is not signed in. ${hint.charAt(0).toUpperCase()}${hint.slice(1)} in a terminal.`;
}
