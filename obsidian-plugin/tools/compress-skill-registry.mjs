import { readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "fflate";
import ts from "typescript";
import { encodeBytes } from "./compress-embedded-assets.mjs";

const decoder = 'import { inflateEmbeddedText } from "../embeddedText";\n';

function packed(text) {
  const bytes = gzipSync(new TextEncoder().encode(text), { level: 9, mtime: 0 });
  return `inflateEmbeddedText(${JSON.stringify(encodeBytes(bytes))}, ${bytes.length})`;
}

// Preserve cooked escapes and evaluate each interpolation in its original scope.
function packInstructions(filename, source) {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  const declarations = file.statements.filter(ts.isVariableStatement)
    .flatMap((s) => [...s.declarationList.declarations]);
  for (const { initializer } of declarations.reverse()) {
    if (!initializer) continue;
    let value;
    if (ts.isNoSubstitutionTemplateLiteral(initializer)) value = packed(initializer.text);
    else if (ts.isTemplateExpression(initializer)) {
      value = packed(initializer.head.text);
      for (const { expression, literal } of initializer.templateSpans) {
        value += "+`" + "${" + expression.getText(file) + "}`+" + packed(literal.text);
      }
    } else continue;
    source = source.slice(0, initializer.getStart(file)) + value + source.slice(initializer.end);
  }
  return decoder + source;
}

// Keep the generated registry readable in source; only the distributed bundle
// carries compressed JSON. The existing worker decoder already includes fflate.
export function compressedSkillRegistry() {
  return {
    name: "compressed-skill-registry",
    setup(build) {
      build.onLoad({ filter: /[/\\](?:agent[/\\]prompt|artifacts[/\\]designSystem)\.ts$/ }, async ({ path: filename }) => ({
        contents: packInstructions(filename, await readFile(filename, "utf8")),
        loader: "ts",
        resolveDir: path.dirname(filename),
      }));
      build.onLoad({ filter: /[/\\]skillRegistry\.generated\.ts$/ }, async ({ path: filename }) => {
        const source = await readFile(filename, "utf8");
        const match = /export const SKILLS: SkillEntry\[\] = ([\s\S]*);\s*$/.exec(source);
        if (!match) throw new Error("Cannot read generated skill registry; regenerate it before bundling.");
        const json = JSON.stringify(JSON.parse(match[1]));
        return {
          contents: decoder + `export const SKILLS = JSON.parse(${packed(json)});`,
          loader: "js",
          resolveDir: path.dirname(filename),
        };
      });
    },
  };
}
