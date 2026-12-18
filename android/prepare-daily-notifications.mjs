import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createContext, runInContext } from "node:vm";

const [reader, destination] = process.argv.slice(2);
const read = file => readFileSync(join(reader, file), "utf8");
const declaration = read("app.js").match(/const dailyPassages = \[[\s\S]*?\n\];/)?.[0];
if (!declaration) throw new Error("Daily verse references are missing.");

const context = createContext({});
runInContext(read("biblia.js") + "\n" + read("edicoes.js") + "\n" + declaration
  + "\nthis.data = { BIBLE, BOOK_CODES, dailyPassages };", context);
const { BIBLE, BOOK_CODES, dailyPassages } = context.data;

const notifications = dailyPassages.map(([code, chapter, verse]) => {
  const book = BOOK_CODES.indexOf(code);
  const entry = BIBLE[book];
  const row = entry?.[1][chapter - 1]?.find(([first]) => first === verse);
  if (!row?.[1]) throw new Error("Unknown daily verse: " + [code, chapter, verse].join(" "));
  return {
    reference: entry[0] + " " + chapter + ":" + verse,
    passage: [book + 1, chapter, verse, verse].join("."),
    text: row[1]
  };
});

if (!notifications.length || new Set(notifications.map(entry => entry.passage)).size !== notifications.length) {
  throw new Error("Daily notification verses must be distinct.");
}
writeFileSync(destination, JSON.stringify(notifications));
console.log("Packed " + notifications.length + " verses for Android notifications.");
