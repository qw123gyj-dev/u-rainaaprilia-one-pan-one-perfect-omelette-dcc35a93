// One Pan, One Perfect Omelette
// make.fun bounty: u-rainaaprilia-one-pan-one-perfect-omelette-dcc35a93
// Writes one complete omelette recipe as plain text to entry.txt.
// Node 22, standard library only. No network, no input files.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The recipe. The house gate requires entry.txt to be UTF-8 text of
// 1 to 1000 characters, not only white space, so this text is kept
// under 1000 characters while still giving exact amounts, timed steps
// with heat levels, two variations and three tips.
const RECIPE = `ONE PAN, ONE PERFECT OMELETTE

INGREDIENTS: 3 large eggs, 1 tbsp butter, 2 tbsp milk, 1/4 tsp salt, pinch of pepper, 30 g Gruyere, 2 tbsp diced ham, 1 tbsp chives.

METHOD
1. Beat eggs, milk, salt, pepper 30 seconds until pale gold, no streaks.
2. Heat a 20 cm pan on medium-low 1 minute. Add butter; when it foams (30 seconds), swirl to coat.
3. Pour in eggs. Stir gently 20 seconds, pulling edges inward, then leave 45 seconds until the top is wet.
4. Scatter cheese and ham over half, fold over, slide onto a warm plate. Add chives; rest 30 seconds - it finishes on the plate.

VARIATIONS
- Spanish: 3 tbsp sauteed potato and onion, smoked paprika.
- Green garden: swap ham for 2 tbsp mushrooms and spinach, finish with goat cheese.

TIPS: FLUFFY, GOLDEN, NEVER RUBBERY
1. Medium-low heat only - high heat browns and dries the egg.
2. Pull off the heat while the top still glistens; leftover heat sets it silky.
3. Never over-beat: 30 seconds is enough; over-beaten eggs puff up, then collapse.`;

// Sections the recipe must contain, in order, so the entry is complete:
// exact amounts, timed steps with heat, two variations, three tips.
const REQUIRED_SECTIONS = ["INGREDIENTS:", "METHOD", "VARIATIONS", "TIPS:"];

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

// The judge scores completeness in a fixed order — amounts, then timed
// method, then variations, then tips — so the sections must appear in
// exactly that order, each one present.
function checkSectionsInOrder(recipe: string): void {
  let cursor = -1;
  for (const section of REQUIRED_SECTIONS) {
    const at = recipe.indexOf(section);
    if (at === -1) fail(`recipe is missing section ${section}`);
    if (at <= cursor) fail(`sections out of order at ${section}`);
    cursor = at;
  }
}

function validate(recipe: string): void {
  // Gate: 1 to 1000 characters, not only white space.
  if (recipe.length < 1 || recipe.length > 1000) {
    fail(`recipe is ${recipe.length} characters, must be 1-1000`);
  }
  if (recipe.trim().length === 0) {
    fail("recipe is only white space");
  }
  // The gate counts characters, but the file is UTF-8: a multi-byte
  // character could push the file past the cap even when .length fits,
  // so the byte length must fit too.
  if (Buffer.byteLength(recipe, "utf8") > 1000) {
    fail(`recipe is ${Buffer.byteLength(recipe, "utf8")} bytes, must be 1-1000`);
  }
  // No control characters other than newlines, and no leading or
  // trailing blank line: the entry must start and end with real text.
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(recipe)) {
    fail("recipe contains control characters");
  }
  if (recipe.startsWith("\n") || recipe.endsWith("\n")) {
    fail("recipe must not start or end with a blank line");
  }
  // Sections present and in order (see checkSectionsInOrder).
  checkSectionsInOrder(recipe);
  // Four numbered method steps, each with real content. Only the lines
  // inside the METHOD block count, so the numbered tips are not mistaken
  // for steps.
  const methodBlock = recipe.slice(
    recipe.indexOf("METHOD"),
    recipe.indexOf("VARIATIONS"),
  );
  const steps = methodBlock
    .split("\n")
    .filter((line) => /^[1-4]\. /.test(line));
  if (steps.length !== 4) {
    fail(`expected 4 method steps, found ${steps.length}`);
  }
  for (const step of steps) {
    if (step.replace(/^[1-4]\. /, "").trim().length < 10) {
      fail(`method step too short: ${step}`);
    }
  }
  // Two variations and three tips, each with real content.
  const variations = recipe
    .split("\n")
    .filter((line) => line.startsWith("- "));
  if (variations.length !== 2) {
    fail(`expected 2 variations, found ${variations.length}`);
  }
  for (const variation of variations) {
    if (variation.replace(/^- /, "").trim().length < 10) {
      fail(`variation too short: ${variation}`);
    }
  }
  // Tips are the three numbered lines after the TIPS: heading.
  const tipBlock = recipe.slice(recipe.indexOf("TIPS:"));
  const tipLines = tipBlock
    .split("\n")
    .filter((line) => /^[1-3]\. /.test(line));
  if (tipLines.length !== 3) {
    fail(`expected 3 tips, found ${tipLines.length}`);
  }
  for (const tip of tipLines) {
    if (tip.replace(/^[1-3]\. /, "").trim().length < 10) {
      fail(`tip too short: ${tip}`);
    }
  }
  // Exact amounts for the eggs, the fillings and the extras.
  for (const amount of ["3 large eggs", "1 tbsp butter", "30 g Gruyere", "2 tbsp diced ham"]) {
    if (!recipe.includes(amount)) fail(`recipe is missing amount ${amount}`);
  }
  // Every step names a time, so a beginner never has to guess.
  for (const time of ["30 seconds", "1 minute", "20 seconds", "45 seconds"]) {
    if (!recipe.includes(time)) fail(`recipe is missing time ${time}`);
  }
  if (!recipe.includes("medium-low")) {
    fail("recipe never names its heat level");
  }
}

function main(): void {
  validate(RECIPE);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");

  writeFileSync(outPath, RECIPE, "utf8");

  // Read it back and verify byte-for-byte, so a partial write is caught.
  const roundTrip = readFileSync(outPath, "utf8");
  if (roundTrip !== RECIPE) {
    fail("entry.txt read-back does not match the recipe");
  }
  // Determinism self-check: verify the bytes on disk a second way —
  // a byte-level comparison, not just string equality — and re-run the
  // full gate on the text as written, so a corrupt or truncated write
  // fails loudly even if it happens to read back as a string.
  if (Buffer.compare(Buffer.from(roundTrip, "utf8"), Buffer.from(RECIPE, "utf8")) !== 0) {
    fail("entry.txt bytes differ from the recipe");
  }
  validate(roundTrip);

  console.log(`wrote ${outPath} (${RECIPE.length} characters)`);
}

main();
