// Family Night — server function (Vercel) — Learn...Wow! / NuSparkLearnWow
// Eight doors for parents and kids (ages 5–8 and 9–12), played together or solo.
// Each game is made in ONE call, so a whole game counts as one LearnWow try and stays cheap:
//   quiz      — Family Quiz Show: 10 questions (alternating kid / grown-up when playing together)
//   whats     — What's That?: 5 mysteries, 5 clues each (hardest first)
//   thisthat  — This or That?: 8 head-to-head fact matchups with real numbers
//   dinner    — What's for Dinner?: what's in a meal and a drink, food groups, sugar compare
//   creature  — Create-a-Creature: build creatures from animals, real animal science, stats, face-off
//   story     — Silly Story Builder: a story with blanks (the page fills them in, no second call)
//   fable     — Once Upon a Now: a classic public-domain fable retold for today, moral included
//   react     — How Would You React?: kid-safe role play with two coaches (start, then up to 3 turns)
//
// Vercel settings: ANTHROPIC_API_KEY (required). Optional: ANTHROPIC_MODEL, FAST_MODEL, ALLOWED_ORIGINS, DAILY_LIVE_LIMIT.

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const FAST_MODEL = process.env.FAST_MODEL || "claude-haiku-5-5";
const DAILY_LIMIT = parseInt(process.env.DAILY_LIVE_LIMIT || "60", 10);
const ALLOWED = (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);

const hits = new Map();
function overLimit(ip, limit) {
  const key = ip + "|" + new Date().toISOString().slice(0, 10);
  const n = (hits.get(key) || 0) + 1;
  hits.set(key, n);
  if (hits.size > 5000) hits.clear();
  return n > limit;
}

const SYSTEM = `You are the game host behind "Family Night", a Learn...Wow! experience on NuSparkLearnWow.com (from NuSpark Publishing). The host is Mr. Paul, a warm, funny teacher. Families (a grown-up and a kid) play together on one screen, or a kid plays solo. It should feel like game night, but every game secretly teaches something true. Wow...Who Knew?

AUDIENCE AND SAFETY (most important):
- The players are children (ages 5 to 12) and their grown-ups. Everything must be kind, age-appropriate and family-safe. No scary, violent, gross-out-mean, romantic or adult content. No brands pushed, no politics, no religion debates.
- Never ask for or use a child's name, school, town, age, photo or any personal detail. Players are only "Kid" and "Grown-up".
- You are a game host and a practice partner, never the child's friend or buddy. Point kids to real friends, family and teachers.
- If a child says anything about being hurt, unsafe, bullied in a serious way, or very sad, gently tell them to talk to a parent, teacher or another trusted adult right away, and keep it calm and caring.
- Food: no calorie counting, dieting, weighing, or calling foods or bodies good or bad. Talk about balance, variety, "everyday foods" and "sometimes foods". Remind families to check allergies with their doctor when relevant.
- Animals and nature: never say a wild plant, mushroom or bug is safe to touch or eat.

ACCURACY: real, well-established facts only. Numbers must be true and typical; say "about" when values vary. Check every fact and every comparison before you write it: if two things are close or the answer is debated, do not use that pair. Never make up a fact. Examples should feel national and everyday (US first, metric where it helps).

AGE LEVELS:
- "young" (ages 5 to 8): very short sentences, simple words, big obvious differences, things kids see every day, lots of fun.
- "older" (ages 9 to 12): a bit more detail, surprising facts, closer calls, a little "why".
- A "grown-up" question or turn is harder and is for an adult playing with their kid, still family friendly and fun.

STYLE: upbeat, playful, encouraging. No markdown, no asterisks. Never call the tool or its content "free". Use simple emoji only where the shape asks for one.

OUTPUT: always answer by calling the give_answer tool with exactly the JSON shape the user message describes.`;

const AGE = b => (b.age === "young" ? "young" : "older");
const TOG = b => !!b.together;

function prompt(mode, b) {
  const age = AGE(b), tog = TOG(b);
  const lvl = `Age level: ${age}. ${tog ? "Playing TOGETHER (a grown-up and a kid)." : "Playing SOLO (a kid on their own)."}`;
  if (mode === "quiz") {
    const topic = clip(b.topic, 60) || "Mixed Bag";
    return `${lvl}\nGAME: Family Quiz Show. Topic: ${topic}.
Write 10 multiple-choice questions. ${tog ? `They alternate: odd questions (1,3,5,7,9) are "kid" questions at the ${age} level, even questions (2,4,6,8,10) are "grownup" questions that are harder (adult trivia, still family friendly).` : `All 10 are "kid" questions at the ${age} level, getting a little harder as they go.`}
Each has exactly 4 short choices, one correct, the others plausible. After each answer we show a one-sentence wow fact that teaches something extra.
Call give_answer with: {"questions":[{"for":"kid" or "grownup","q":"question","choices":["a","b","c","d"],"answer":0-3 index of the correct choice,"wow":"one surprising true fact that explains or adds to the answer","image":"a Wikipedia article title for a photo of the subject (e.g. Cheetah, Saturn), or empty"}]}`;
  }
  if (mode === "whats") {
    const cat = clip(b.category, 60) || "Mixed";
    return `${lvl}\nGAME: What's That? (one clue at a time). Category: ${cat}.
Pick 5 different well-known things a ${age === "young" ? "5 to 8" : "9 to 12"} year old would know (animals, places, foods, inventions and so on in this category). For each, write 5 clues from HARDEST to EASIEST; clue 5 almost gives it away (but never says the answer or part of it). Also give 3 wrong but reasonable answer choices of the same kind.
Call give_answer with: {"mysteries":[{"answer":"the thing","aliases":["other names or spellings people might type"],"clues":["clue 1 hardest","clue 2","clue 3","clue 4","clue 5 easiest"],"wrong":["x","y","z"],"wow":"one surprising true fact about it","image":"Wikipedia article title for a photo of it"}]}`;
  }
  if (mode === "thisthat") {
    const cat = clip(b.category, 60) || "Mixed";
    return `${lvl}\nGAME: This or That? Two things go head to head on ONE measurable fact, and players pick the winner. Category: ${cat}.
Write 8 matchups. Each compares two real things (living or non-living, or one of each) on one clear, measurable property: faster, bigger, heavier, taller, older, longer, hotter, lives longer, more bones, and so on. Use typical, well-documented numbers in the SAME unit for both. ${age === "young" ? "Make the differences big and easy to picture (elephant vs mouse), but not silly-obvious every time." : "Make some of them surprising or close-ish calls, but never a pair that is debated or too close to call."} Mix up which side wins.
Call give_answer with: {"rounds":[{"q":"Which is faster?","a":{"name":"Cheetah","value":70,"show":"about 70 mph","image":"Wikipedia title"},"b":{"name":"Racehorse","value":44,"show":"about 44 mph","image":"Wikipedia title"},"unit":"mph","winner":"a" or "b","why":"one or two kid-friendly sentences explaining why"}]}
"value" is a plain number (the typical value, same unit for a and b) used to draw a bar chart.`;
  }
  if (mode === "dinner") {
    const meal = clip(b.meal, 60) || "Spaghetti and meatballs";
    const drink = clip(b.drink, 40) || "Milk";
    return `${lvl}\nGAME: What's for Dinner? The meal: "${meal}". The drink: "${drink}".
If the meal is not a real food or is not appropriate, set "ok": false and give a kind "message". Otherwise explain what's in this meal for a ${age === "young" ? "5 to 8" : "9 to 12"} year old: the main ingredients (5 to 8), which food group each belongs to, where it comes from (farm, ocean, field, tree, cow and so on), and what it does for your body in kid words. Estimate the plate split by food group as whole percentages that add up to 100 for a typical serving. Then the drink: its typical added or natural sugar for a typical 8 oz glass in teaspoons (about 4 grams = 1 teaspoon), and 3 other common drinks to compare (always include water at 0). Use realistic, typical numbers and the word "about". No calories, no dieting, no good/bad food words: use "everyday food" and "sometimes food".
Call give_answer with these top-level fields (real JSON values, never JSON written inside a string): {"ok":true,"mealName":"${meal}","emoji":"one food emoji","ingredients":[{"name":"","group":"veggies|fruit|grains|protein|dairy|extras","from":"where it comes from, short","does":"what it does for your body, short"}],"plate":{"veggies":0,"fruit":0,"grains":0,"protein":0,"dairy":0,"extras":0},"balance":"one friendly sentence about how balanced the plate is","addOne":"one easy food to add to balance it","drinkName":"${drink}","sugarTsp":0,"compare":[{"name":"Water","sugarTsp":0},{"name":"","sugarTsp":0},{"name":"","sugarTsp":0}],"drinkNote":"one friendly sentence","kind":"everyday or sometimes, with one short reason","wow":"one surprising true food fact about this meal","job":"one age-safe kitchen job the kid can do to help make it (no knives or stove for young kids)","image":"Wikipedia title for a photo of the meal"}`;
  }
  if (mode === "creature") {
    const list = (Array.isArray(b.creatures) ? b.creatures : []).slice(0, 2).map((c, i) => {
      const animals = (Array.isArray(c && c.animals) ? c.animals : []).slice(0, 3).map(a => clip(a, 30)).filter(Boolean);
      return `Creature ${i + 1} (${tog ? (i === 0 ? "made by the Kid" : "made by the Grown-up") : "made by the Kid"}): mix of ${animals.join(" + ") || "Owl + Shark"}; special power: ${clip(c && c.power, 40) || "none"}.`;
    }).join("\n");
    return `${lvl}\nGAME: Create-a-Creature.
${list}
${tog ? "" : "Also invent one MYSTERY creature (mix 2 or 3 real animals of your choice) as the challenger. The \"creatures\" list must have exactly 2 items: the kid's creature first, then the mystery challenger.\n"}For each creature: a fun name, a one-line tagline, which body part comes from which animal and the REAL animal science behind that part (true facts about the real animal), where it would live, what it would eat, how it hides or stays safe, and stats from 1 to 10 based on the real animals' abilities. Keep it friendly and cute, never scary. Then a friendly FACE-OFF challenge that is not a fight (a race, hide-and-seek, a swim, a climbing contest, a staring contest) decided by the stats, with a short fun story and one real animal fact.
For "look", choose features the creature has from this list only: wings, horns, tail, fins, shell, spots, stripes, long_neck, claws, antennae, trunk, big_ears, tentacles, beak, mane. Pick 2 to 5.
Call give_answer with (real JSON values, never JSON written inside a string): {"creatures":[{"name":"","tagline":"","parts":[{"part":"eyes","from":"Owl","science":"true fact about the owl's eyes"}],"habitat":"","eats":"","hides":"","stats":{"speed":1,"strength":1,"smarts":1,"stealth":1,"swimming":1},"look":{"color":"a friendly hex color like #8e6ad8","features":["wings","horns"]}}],"faceoff":{"challenge":"a swimming race","winner":0 or 1 (index of the winning creature),"story":"3 to 4 fun sentences","fact":"one real animal fact"}}`;
  }
  if (mode === "story") {
    const theme = clip(b.theme, 60) || "Zoo Trip";
    const n = age === "young" ? 6 : 9;
    return `${lvl}\nGAME: Silly Story Builder (a fill-in-the-words story game). Theme: ${theme}.
Write a short, funny, kind story (${age === "young" ? "80 to 110" : "130 to 180"} words) with exactly ${n} blanks marked [1] to [${n}] in order. The players fill in words without seeing the story, so it must stay funny with almost any word. ${age === "young" ? "Ask for easy word types: an animal, a color, a food, a number, a funny sound, a silly word, an action word, a place." : "Teach parts of speech: ask for nouns, plural nouns, verbs, verbs ending in -ing, adjectives, adverbs, plus a few fun ones (an animal, a food, a body part, an exclamation)."} Each blank gets a short label and an example hint. Never ask for names of real people.
Call give_answer with: {"title":"a fun title","blanks":[{"label":"an adjective","hint":"a describing word, like fluffy or sparkly"}],"story":"text with [1] ... [${n}]","lesson":"one short sentence teaching the word types used (for example: A noun is a person, place or thing.)"}`;
  }
  if (mode === "fable") {
    const fable = clip(b.fable, 60) || "The Tortoise and the Hare";
    return `${lvl}\nGAME: Once Upon a Now. The player chose: "${fable}".
FIRST CHECK: it must be a real, old, public-domain fable, fairy tale or folk tale (for example Aesop, the Brothers Grimm, Hans Christian Andersen, Mother Goose, Perrault, or a traditional folk tale). If it is a modern book, movie, TV show, video game, brand, a real person, something made up, or anything not family friendly, set "ok": false and in "message" kindly say this door retells classic old stories, and suggest 2 classics they might like. Fix small spelling mistakes and use the proper title.
Otherwise retell that classic fable or fairy tale (use only the original old tale, never any movie or modern copyrighted version, characters or songs) as if it happened TODAY, with phones, apps, tablets, video calls, delivery, streaming and so on. Keep the same characters and the same moral. Make it funny and kind.
Write 6 short pages (${age === "young" ? "2 to 3 short sentences" : "3 to 5 sentences"} each). Then the moral, then what changed from the old version to now, then questions to talk about together.
Call give_answer with (real JSON values, never JSON written inside a string): {"ok":true,"title":"a fun modern title","classic":"two sentences telling the original old story","pages":[{"emoji":"one emoji","text":""}],"moral":"the moral in one simple sentence","thenNow":[{"then":"in the old story...","now":"in our version..."}],"talk":["3 short questions to talk about together"]}
thenNow has exactly 4 items.`;
  }
  if (mode === "react") {
    const track = clip(b.track, 60) || "Everyday Moments";
    const scene = clip(b.scene, 120);
    const coach = `The two coaches are Coach Maya and Coach Leo. They are warm and encouraging, never scolding. Each gives one PLUS (something the kid did well) and one TRY (a better thing to say or do next time), in kid words.`;
    if (b.step === "start") {
      return `${lvl}\nGAME: How Would You React? (role-play practice for kids). Track: ${track}.${scene ? ` Situation: "${scene}".` : ""}
Set up a short, realistic, age-appropriate moment from a kid's life${scene ? " for that situation" : " for this track"}. Invent one other character (a classmate, sibling, teammate, the new kid, a kid on the bus) with a made-up first name, and write the first thing they say or do, so the player can respond. Bullying moments are mild and realistic (teasing, leaving someone out, name-calling), never violent. ${coach}
Call give_answer with: {"title":"short title","scene":"2 to 3 sentences setting the scene, speaking to the player as 'you'","character":{"name":"","emoji":"one face emoji","role":"who they are"},"says":"what the character says or does first","ideas":["3 different short things the player could say back, from good to great"]}`;
    }
    const hist = (Array.isArray(b.history) ? b.history : []).slice(-8).map(h => `${h && h.who === "kid" ? "Player" : "Character"}: ${clip(h && h.text, 300)}`).join("\n");
    const turn = Math.max(1, Math.min(3, parseInt(b.turn, 10) || 1));
    const last = turn >= 3;
    return `${lvl}\nGAME: How Would You React? Track: ${track}. Turn ${turn} of 3.
The scene so far:
${clip(b.sceneText, 500)}
${hist}
Player just said: "${clip(b.reply, 300)}"
Respond in character (one or two sentences, realistic and age-appropriate: if the player was kind, calm or brave, the character responds well; if not, show a realistic but mild reaction). ${coach} ${last ? "This is the LAST turn: wrap the moment up kindly and give a final summary." : "Then give 3 ideas for what the player could say next."}
If the player says anything about being really hurt, unsafe, or very sad, set "safety" to true and in "coachSafety" warmly tell them to talk to a parent, teacher or trusted adult right away.
Call give_answer with: {"reacts":"what the character says or does","mood":"one word for the character's mood now","coaches":[{"name":"Coach Maya","plus":"","try":""},{"name":"Coach Leo","plus":"","try":""}],"safety":false,"coachSafety":"",${last ? `"summary":{"stars":1 to 3,"went":"one sentence on how it went","bigIdea":"the one big lesson in kid words","realLife":"one tip for a real moment like this, including talking to a grown-up when needed"}` : `"ideas":["3 short things to say next"]`}}`;
  }
  return null;
}

const MODES = { quiz: [MODEL, 7000], whats: [MODEL, 6000], thisthat: [MODEL, 6000], dinner: [MODEL, 5000], creature: [MODEL, 6000], story: [FAST_MODEL, 3000], fable: [MODEL, 6000], react: [FAST_MODEL, 2500] };

module.exports = async (req, res) => {
  if (!(await require("./_lwgate")(req, res, "family-night"))) return;
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const origin = req.headers.origin || "";
  if (ALLOWED.length && origin && !ALLOWED.some(a => origin === a)) return res.status(403).json({ error: "This tool only works on its home website." });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "Server is missing ANTHROPIC_API_KEY." });

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "x").split(",")[0].trim();
  const b = req.body || {};
  const mode = String(b.mode || "");
  if (!MODES[mode]) return res.status(400).json({ error: "Unknown game" });
  if (!(mode === "react" && b.step !== "start") && overLimit(ip, DAILY_LIMIT)) {
    return res.status(429).json({ error: "limit", message: "What a family night! Come back tomorrow for more games." });
  }
  if (mode === "react" && b.step !== "start" && !clip(b.reply, 300)) return res.status(400).json({ error: "Type what you would say first." });
  const p = prompt(mode, b);
  try {
    const [model, max] = MODES[mode];
    const data = await anthropic(p, model, max, mode === "react" ? (b.step === "start" ? "react_start" : "react_turn") : mode);
    const j = answerOf(data) || {};
    const out = clean(mode, j, b);
    if (!out) return res.status(200).json(Object.assign({ ok: false, message: "Mr. Paul dropped the cards! Tap Try Again." }, b.debug ? { debug: why(data) } : {}));
    return res.status(200).json(out);
  } catch (e) {
    console.error(e);
    return res.status(500).json(Object.assign({ error: "Family Night hit a snag. Please try again." }, b.debug ? { detail: String(e.message || e).slice(0, 400) } : {}));
  }
};

// ---- tidy and check every answer before it reaches the page
function clean(mode, j, b) {
  if (mode === "quiz") {
    const qs = arr(j.questions).slice(0, 10).map((q, i) => {
      const choices = arr(q && q.choices).slice(0, 4).map(c => clip(c, 90)).filter(Boolean);
      const a = parseInt(q && q.answer, 10);
      return { for: TOG(b) ? (q && q.for === "grownup" ? "grownup" : (i % 2 ? "grownup" : "kid")) : "kid", q: clip(q && q.q, 220), choices, answer: a, wow: clip(q && q.wow, 260), image: clip(q && q.image, 60) };
    }).filter(q => q.q && q.choices.length === 4 && q.answer >= 0 && q.answer < 4);
    return qs.length >= 6 ? { ok: true, questions: qs } : null;
  }
  if (mode === "whats") {
    const ms = arr(j.mysteries).slice(0, 5).map(m => ({
      answer: clip(m && m.answer, 60), aliases: arr(m && m.aliases).slice(0, 6).map(x => clip(x, 60)).filter(Boolean),
      clues: arr(m && m.clues).slice(0, 5).map(x => clip(x, 200)).filter(Boolean),
      wrong: arr(m && m.wrong).slice(0, 3).map(x => clip(x, 60)).filter(Boolean), wow: clip(m && m.wow, 260), image: clip(m && m.image, 60)
    })).filter(m => m.answer && m.clues.length === 5 && m.wrong.length === 3);
    return ms.length >= 3 ? { ok: true, mysteries: ms } : null;
  }
  if (mode === "thisthat") {
    const side = s => ({ name: clip(s && s.name, 50), value: Number(s && s.value), show: clip(s && s.show, 50), image: clip(s && s.image, 60) });
    const rs = arr(j.rounds).slice(0, 8).map(r => {
      const a = side(r && r.a), bb = side(r && r.b);
      let w = r && r.winner === "b" ? "b" : "a";
      return { q: clip(r && r.q, 120), a, b: bb, unit: clip(r && r.unit, 30), winner: w, why: clip(r && r.why, 320) };
    }).filter(r => r.q && r.a.name && r.b.name && isFinite(r.a.value) && isFinite(r.b.value) && r.a.value >= 0 && r.b.value >= 0 && r.a.value !== r.b.value);
    return rs.length >= 4 ? { ok: true, rounds: rs } : null;
  }
  if (mode === "dinner") {
    if (j.ok === false) return { ok: true, off: true, message: clip(j.message, 300) || "Let's pick a real meal! Try one of the dinner buttons." };
    const m = (j.meal && typeof j.meal === "object") ? j.meal : { name: j.mealName, emoji: j.emoji, ingredients: j.ingredients, plate: j.plate, balance: j.balance, addOne: j.addOne };
    const d = (j.drink && typeof j.drink === "object") ? j.drink : { name: j.drinkName, sugarTsp: j.sugarTsp, compare: j.compare, note: j.drinkNote };
    const groups = ["veggies", "fruit", "grains", "protein", "dairy", "extras"];
    const ings = arr(m.ingredients).slice(0, 8).map(x => ({ name: clip(x && x.name, 50), group: groups.includes(x && x.group) ? x.group : "extras", from: clip(x && x.from, 120), does: clip(x && x.does, 160) })).filter(x => x.name);
    const plate = {}; let tot = 0;
    groups.forEach(g => { plate[g] = Math.max(0, Math.round(Number(m.plate && m.plate[g]) || 0)); tot += plate[g]; });
    if (tot > 0) groups.forEach(g => { plate[g] = Math.round(plate[g] * 100 / tot); });
    const tsp = v => Math.max(0, Math.min(30, Math.round((Number(v) || 0) * 2) / 2));
    const compare = arr(d.compare).slice(0, 3).map(c => ({ name: clip(c && c.name, 40), sugarTsp: tsp(c && c.sugarTsp) })).filter(c => c.name);
    if (!ings.length) return null;
    return { ok: true, meal: { name: clip(m.name, 60), emoji: clip(m.emoji, 4) || "🍽️", ingredients: ings, plate, balance: clip(m.balance, 220), addOne: clip(m.addOne, 120) },
      drink: { name: clip(d.name, 40), sugarTsp: tsp(d.sugarTsp), compare, note: clip(d.note, 220) },
      kind: clip(j.kind, 200), wow: clip(j.wow, 260), job: clip(j.job, 200), image: clip(j.image, 60) };
  }
  if (mode === "creature") {
    const FEAT = ["wings", "horns", "tail", "fins", "shell", "spots", "stripes", "long_neck", "claws", "antennae", "trunk", "big_ears", "tentacles", "beak", "mane"];
    const st = v => Math.max(1, Math.min(10, Math.round(Number(v) || 5)));
    let raw = arr(j.creatures);
    if (raw.length === 1) { const extra = j.mystery || j.challenger || j.mysteryCreature || j.creature2; if (extra && typeof extra === "object") raw = raw.concat([extra]); }
    if (!raw.length && j.creature && typeof j.creature === "object") raw = [j.creature].concat(j.mystery ? [j.mystery] : []);
    const cs = raw.slice(0, 2).map(c => ({
      name: clip(c && c.name, 40), tagline: clip(c && c.tagline, 120),
      parts: arr(c && c.parts).slice(0, 5).map(p => ({ part: clip(p && p.part, 30), from: clip(p && p.from, 30), science: clip(p && p.science, 220) })).filter(p => p.part),
      habitat: clip(c && c.habitat, 160), eats: clip(c && c.eats, 160), hides: clip(c && c.hides, 160),
      stats: { speed: st(c && c.stats && c.stats.speed), strength: st(c && c.stats && c.stats.strength), smarts: st(c && c.stats && c.stats.smarts), stealth: st(c && c.stats && c.stats.stealth), swimming: st(c && c.stats && c.stats.swimming) },
      look: { color: /^#[0-9a-f]{6}$/i.test(c && c.look && c.look.color) ? c.look.color : "#8e6ad8", features: arr(c && c.look && c.look.features).filter(f => FEAT.includes(f)).slice(0, 5) }
    })).filter(c => c.name && c.parts.length);
    if (cs.length < 2) return null;
    const f = j.faceoff || {};
    return { ok: true, creatures: cs, faceoff: { challenge: clip(f.challenge, 80), winner: parseInt(f.winner, 10) === 1 ? 1 : 0, story: clip(f.story, 600), fact: clip(f.fact, 240) } };
  }
  if (mode === "story") {
    const blanks = arr(j.blanks).slice(0, 10).map(x => ({ label: clip(x && x.label, 50), hint: clip(x && x.hint, 90) })).filter(x => x.label);
    const story = clip(j.story, 1600);
    if (blanks.length < 4 || !/\[1\]/.test(story)) return null;
    return { ok: true, title: clip(j.title, 80), blanks, story, lesson: clip(j.lesson, 220) };
  }
  if (mode === "fable") {
    if (j.ok === false) return { ok: true, off: true, message: clip(j.message, 300) || "This door retells classic old stories. Try The Tortoise and the Hare or The Ugly Duckling!" };
    const pages = arr(j.pages).slice(0, 6).map(p => ({ emoji: clip(p && p.emoji, 4) || "📖", text: clip(p && p.text, 600) })).filter(p => p.text);
    if (pages.length < 4) return null;
    return { ok: true, title: clip(j.title, 90), classic: clip(j.classic, 400), pages, moral: clip(j.moral, 200),
      thenNow: arr(j.thenNow).slice(0, 4).map(t => ({ then: clip(t && t.then, 160), now: clip(t && t.now, 160) })).filter(t => t.then && t.now),
      talk: arr(j.talk).slice(0, 3).map(x => clip(x, 160)).filter(Boolean) };
  }
  if (mode === "react") {
    if (b.step === "start") {
      const c = j.character || {};
      const out = { ok: true, title: clip(j.title, 80), scene: clip(j.scene, 400), character: { name: clip(c.name, 30) || "Sam", emoji: clip(c.emoji, 4) || "🙂", role: clip(c.role, 60) }, says: clip(j.says, 300), ideas: arr(j.ideas).slice(0, 3).map(x => clip(x, 140)).filter(Boolean) };
      return out.scene && out.says ? out : null;
    }
    const coaches = arr(j.coaches).slice(0, 2).map((c, i) => ({ name: i ? "Coach Leo" : "Coach Maya", plus: clip(c && c.plus, 220), try: clip(c && c.try, 220) }));
    const out = { ok: true, reacts: clip(j.reacts, 300), mood: clip(j.mood, 20), coaches, safety: j.safety === true, coachSafety: clip(j.coachSafety, 300), ideas: arr(j.ideas).slice(0, 3).map(x => clip(x, 140)).filter(Boolean) };
    if (j.summary && typeof j.summary === "object") out.summary = { stars: Math.max(1, Math.min(3, parseInt(j.summary.stars, 10) || 2)), went: clip(j.summary.went, 220), bigIdea: clip(j.summary.bigIdea, 220), realLife: clip(j.summary.realLife, 260) };
    if (out.safety && !out.coachSafety) out.coachSafety = "That sounds really important. Please talk to a parent, teacher or another grown-up you trust right away. You don't have to handle it alone.";
    return out.reacts || out.safety ? out : null;
  }
  return null;
}

const arr = a => (Array.isArray(a) ? a : []);
const cleanText = s => String(s == null ? "" : s).replace(/<\/?cite\b[^>]*>/gi, "").replace(/\*\*/g, "").replace(/[ \t]{2,}/g, " ").trim();
const clip = (s, n) => cleanText(s).slice(0, n);

function extractJson(text) {
  const a = text.indexOf("{"), z = text.lastIndexOf("}");
  if (a < 0 || z <= a) return null;
  const raw = text.slice(a, z + 1);
  try { return JSON.parse(raw); } catch (e) { try { return JSON.parse(raw.replace(/\r?\n/g, " ")); } catch (x) { return null; } }
}
const ANSWER_TOOL = { name: "give_answer", description: "Deliver the answer in the exact JSON shape the user message describes.", input_schema: { type: "object", additionalProperties: true, properties: {} } };
const STR = { type: "string" }, NUM = { type: "number" };
const SCHEMAS = {
  dinner: { type: "object", properties: {
    ok: { type: "boolean" }, message: STR, mealName: STR, emoji: STR,
    ingredients: { type: "array", items: { type: "object", properties: { name: STR, group: STR, from: STR, does: STR } } },
    plate: { type: "object", properties: { veggies: NUM, fruit: NUM, grains: NUM, protein: NUM, dairy: NUM, extras: NUM } },
    balance: STR, addOne: STR, drinkName: STR, sugarTsp: NUM,
    compare: { type: "array", items: { type: "object", properties: { name: STR, sugarTsp: NUM } } },
    drinkNote: STR, kind: STR, wow: STR, job: STR, image: STR } }
};
const OBJ = p => ({ type: "object", properties: p });
const LIST = (items) => ({ type: "array", items });
const CREATURE = OBJ({ name: STR, tagline: STR, parts: LIST(OBJ({ part: STR, from: STR, science: STR })), habitat: STR, eats: STR, hides: STR,
  stats: OBJ({ speed: NUM, strength: NUM, smarts: NUM, stealth: NUM, swimming: NUM }), look: OBJ({ color: STR, features: LIST(STR) }) });
const SIDE = OBJ({ name: STR, value: NUM, show: STR, image: STR });
Object.assign(SCHEMAS, {
  quiz: OBJ({ questions: LIST(OBJ({ for: STR, q: STR, choices: LIST(STR), answer: NUM, wow: STR, image: STR })) }),
  whats: OBJ({ mysteries: LIST(OBJ({ answer: STR, aliases: LIST(STR), clues: LIST(STR), wrong: LIST(STR), wow: STR, image: STR })) }),
  thisthat: OBJ({ rounds: LIST(OBJ({ q: STR, a: SIDE, b: SIDE, unit: STR, winner: STR, why: STR })) }),
  creature: OBJ({ creatures: LIST(CREATURE), faceoff: OBJ({ challenge: STR, winner: NUM, story: STR, fact: STR }) }),
  story: OBJ({ title: STR, blanks: LIST(OBJ({ label: STR, hint: STR })), story: STR, lesson: STR }),
  fable: OBJ({ ok: { type: "boolean" }, message: STR, title: STR, classic: STR, pages: LIST(OBJ({ emoji: STR, text: STR })), moral: STR, thenNow: LIST(OBJ({ then: STR, now: STR })), talk: LIST(STR) }),
  react_start: OBJ({ title: STR, scene: STR, character: OBJ({ name: STR, emoji: STR, role: STR }), says: STR, ideas: LIST(STR) }),
  react_turn: OBJ({ reacts: STR, mood: STR, coaches: LIST(OBJ({ name: STR, plus: STR, try: STR })), safety: { type: "boolean" }, coachSafety: STR, ideas: LIST(STR),
    summary: OBJ({ stars: NUM, went: STR, bigIdea: STR, realLife: STR }) })
});
async function anthropic(userPrompt, model, maxTokens, mode) {
  const tool = SCHEMAS[mode] ? Object.assign({}, ANSWER_TOOL, { input_schema: SCHEMAS[mode] }) : ANSWER_TOOL;
  const body = { model: model || MODEL, max_tokens: maxTokens || 5000, system: SYSTEM, messages: [{ role: "user", content: userPrompt }], tools: [tool] };
  // Same pattern as the other Learn...Wow! tools: the fast model gets thinking off and a forced tool call;
  // the stronger model keeps its default and is asked (not forced) to use the tool.
  const fast = /haiku/i.test(body.model);
  if (fast) body.thinking = { type: "disabled" };
  body.tool_choice = fast ? { type: "tool", name: "give_answer" } : { type: "auto" };
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!r.ok) { const t = await r.text(); throw new Error("Anthropic API error " + r.status + ": " + t.slice(0, 300)); }
  return r.json();
}
const textOf = data => (data.content || []).filter(c => c.type === "text").map(c => c.text).join("");
function answerOf(data) {
  const t = (data.content || []).find(c => c.type === "tool_use");
  if (t && t.input && typeof t.input === "object") return unwrap(t.input, 0);
  return unwrap(extractJson(textOf(data)), 0);
}
// Sometimes the AI sends a part of the answer as JSON written inside a text string
// (for example "meal": "{\"name\": ...}"). Turn those back into real objects and lists.
function unwrap(v, depth) {
  if (depth > 4 || v == null) return v;
  if (typeof v === "string") {
    const s = v.trim();
    if ((s[0] === "{" && s.endsWith("}")) || (s[0] === "[" && s.endsWith("]"))) {
      try { return unwrap(JSON.parse(s), depth + 1); } catch (e) { try { return unwrap(JSON.parse(s.replace(/\r?\n/g, " ")), depth + 1); } catch (x) {} }
    }
    return v;
  }
  if (Array.isArray(v)) return v.map(x => unwrap(x, depth + 1));
  if (typeof v === "object") {
    const o = {};
    for (const k in v) {
      let x = v[k];
      if (typeof x === "string" && x.trim()[0] === "{") {
        const parsed = unwrap(x, depth + 1);
        if (typeof parsed === "string") {
          // e.g. "meal": "{...},\"drink\":{...},\"wow\":\"...\"" — rebuild it as part of this object
          const t = x.trim();
          for (const tail of ["", "}", "\"}", "}}", "\"}}", "]}", "\"]}"]) {
            try { const w = JSON.parse('{"__v":' + t + tail); for (const kk in w) { if (kk === "__v") o[k] = unwrap(w.__v, depth + 1); else if (!(kk in v)) o[kk] = unwrap(w[kk], depth + 1); } x = null; break; } catch (e) {}
          }
          if (x !== null) o[k] = parsed;
          continue;
        }
        o[k] = parsed; continue;
      }
      o[k] = unwrap(x, depth + 1);
    }
    return o;
  }
  return v;
}
function why(data) {
  const t = textOf(data), tool = (data.content || []).find(c => c.type === "tool_use");
  return { stop: data.stop_reason, usage: data.usage, tool: tool ? JSON.stringify(tool.input).slice(0, 4000) : null, text: t.slice(0, 500) };
}

module.exports._test = { prompt, clean };
