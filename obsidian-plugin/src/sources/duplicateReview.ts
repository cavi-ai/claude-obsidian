// The duplicate step every folder tidy runs first: find copies, review, trash the accepted ones.

import { TFile, parseYaml, type App } from "obsidian";
import { CompanionNotice as Notice } from "../notice";
import { readFrontmatter, stripFrontmatter } from "../markdown/frontmatter";
import { errorMessage } from "../records";
import { DuplicateReviewModal } from "../view/DuplicateReviewModal";
import { findDuplicateGroups, keeperRename, type DuplicateCandidate, type DuplicateGroup } from "./duplicates";

export type AskDuplicates = (groups: DuplicateGroup[]) => Promise<DuplicateGroup[] | null>;

const askWithModal = (app: App): AskDuplicates => (groups) =>
  new Promise((resolve) => new DuplicateReviewModal(app, groups, resolve).open());

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);

async function duplicateCandidates(app: App, files: TFile[]): Promise<DuplicateCandidate[]> {
  const out: DuplicateCandidate[] = [];
  for (const file of files) {
    const content = await app.vault.cachedRead(file);
    const fm = readFrontmatter(content, parseYaml);
    const title = text(fm?.title);
    const url = text(fm?.source) ?? text(fm?.url);
    out.push({ path: file.path, body: stripFrontmatter(content), createdAt: file.stat.ctime, ...(title ? { title } : {}), ...(url ? { url } : {}) });
  }
  return out;
}

/**
 * Find copies among `files`, trash the ones the review accepts, and return the
 * files still in the vault. A kept "X 3" is renamed to "X" when that name is free.
 */
export async function reviewDuplicates(app: App, files: TFile[], ask: AskDuplicates = askWithModal(app)): Promise<TFile[]> {
  const groups = findDuplicateGroups(await duplicateCandidates(app, files));
  if (groups.length === 0) return files;
  const accepted = await ask(groups);
  if (!accepted || accepted.length === 0) return files;

  const trashed = new Set<TFile>();
  const failures: string[] = [];
  let renamed = 0;
  for (const group of accepted) {
    let trashedHere = 0;
    for (const path of group.duplicates) {
      const file = app.vault.getAbstractFileByPath(path);
      if (!(file instanceof TFile)) continue;
      try {
        await app.fileManager.trashFile(file);
        trashed.add(file);
        trashedHere++;
      } catch (error) {
        failures.push(`${path}: ${errorMessage(error)}`);
      }
    }
    const keeper = app.vault.getAbstractFileByPath(group.keep);
    const target = trashedHere > 0 ? keeperRename(group.keep, (path) => app.vault.getAbstractFileByPath(path) !== null) : undefined;
    if (keeper instanceof TFile && target) {
      try {
        await app.fileManager.renameFile(keeper, target);
        renamed++;
      } catch (error) {
        failures.push(`${group.keep}: ${errorMessage(error)}`);
      }
    }
  }

  const renamedNote = renamed > 0 ? ` Renamed ${renamed} kept note${renamed === 1 ? "" : "s"}.` : "";
  const failedNote = failures.length > 0 ? ` ${failures.length} failed — ${failures[0]}` : "";
  new Notice(`Moved ${trashed.size} duplicate note${trashed.size === 1 ? "" : "s"} to trash.${renamedNote}${failedNote}`);
  return files.filter((file) => !trashed.has(file));
}
