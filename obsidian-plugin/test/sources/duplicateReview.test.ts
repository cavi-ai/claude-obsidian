import { App, clearNotices, getLastOpenedModal, getNoticeMessages, TFolder, type FakeElement, type TFile } from "obsidian";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActivityStore } from "../../src/activity/store";
import { ClippingsController } from "../../src/sources/clippings";
import { reviewDuplicates } from "../../src/sources/duplicateReview";
import { DEFAULT_SETTINGS } from "../../src/types";

const DIR = "Library/audio-signal-processing";
const clip = (summary: string, body: string): string =>
  `---\ntitle: "DeFormer: Latent-Based Music Source Separation Beyond Four Stems"\nsummary: ${summary}\nsource_enriched: true\n---\n${body}`;

function seedCopies(app: App): TFile[] {
  return [
    app.vault.seed(`${DIR}/DeFormer.md`, clip("A latent approach.", "## DeFormer\n\nLatent-Based Music Source Separation")),
    app.vault.seed(`${DIR}/DeFormer 2.md`, clip("A latent approach, title only.", "## DeFormer\n\nLatent-Based Music Source Separation")),
    app.vault.seed(`${DIR}/DeFormer 3.md`, clip("Splits mixtures into 12 stems.", "DeFormer separates a stereo mixture into 12 instrument stems and beats four retrained baselines by 1.06 dB cSDR.")),
    app.vault.seed(`${DIR}/Audio Embeddings.md`, "Vectors for sound."),
  ];
}

beforeEach(() => clearNotices());

describe("reviewDuplicates", () => {
  it("trashes the accepted copies, renames the kept note to the clean name, and returns what is left", async () => {
    const app = new App();
    const [, , full, other] = seedCopies(app);
    const ask = vi.fn(async (groups) => groups);
    const left = await reviewDuplicates(app, app.vault.getMarkdownFiles(), ask);
    expect(ask.mock.calls[0]?.[0]).toEqual([{ keep: `${DIR}/DeFormer 3.md`, duplicates: [`${DIR}/DeFormer 2.md`, `${DIR}/DeFormer.md`], reason: "same title" }]);
    expect(app.vault.trashed).toEqual([`${DIR}/DeFormer 2.md`, `${DIR}/DeFormer.md`]);
    expect(full!.path).toBe(`${DIR}/DeFormer.md`);
    expect(left).toEqual([full, other]);
    expect(getNoticeMessages()).toEqual(["Moved 2 duplicate notes to trash. Renamed 1 kept note."]);
  });

  it("keeps every note when the review is dismissed", async () => {
    const app = new App();
    const files = seedCopies(app);
    expect(await reviewDuplicates(app, files, async () => null)).toEqual(files);
    expect(app.vault.trashed).toEqual([]);
  });
});

describe("folder organize", () => {
  it("reviews duplicates before planning moves, even with auto-apply on", async () => {
    const app = new App();
    const files = seedCopies(app);
    const complete = vi.fn(async () => ({ text: JSON.stringify([{ path: `${DIR}/DeFormer 3.md`, domain: "separation" }, { path: `${DIR}/Audio Embeddings.md`, domain: "features" }]) }));
    const settings = { ...structuredClone(DEFAULT_SETTINGS), enrichAutoApply: true };
    const organize = new ClippingsController({
      app,
      settings: () => settings,
      activity: () => new ActivityStore(),
      enrichment: () => ({}) as never,
      router: () => ({ complete }) as never,
      diagnostics: () => ({ log: () => {} }) as never,
      providerErrorHint: () => null,
    });
    const run = organize.organizeFolder(Object.assign(new TFolder(), { path: DIR, children: files }));
    await vi.waitFor(() => expect(getLastOpenedModal()?.titleEl.textContent).toBe("2 duplicate notes"));
    expect(complete).not.toHaveBeenCalled();
    const modal = getLastOpenedModal() as unknown as { contentEl: FakeElement };
    modal.contentEl.querySelectorAll("button").find((button) => button.textContent === "Move selected to trash")!.dispatchEvent({ type: "click" });
    await run;
    expect(app.vault.trashed).toHaveLength(2);
    expect(complete.mock.calls).toHaveLength(1);
    expect(JSON.stringify(complete.mock.calls[0])).not.toContain("DeFormer 2.md");
    expect(files[2]!.path).toBe(`${DIR}/separation/DeFormer.md`);
  });
});
