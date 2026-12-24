/**
 * Blocklist for English, Tamil (script) and Tanglish. Matches are HELD for
 * review, never published. This list is a starting point: have a native
 * Tamil speaker review and extend it before launch.
 */
const ENGLISH = [
  "fuck", "shit", "bitch", "bastard", "asshole", "dick", "pussy", "slut", "whore",
  "cunt", "nigger", "faggot", "retard", "kill yourself", "kys", "rape",
];
const TANGLISH = [
  "otha", "ootha", "punda", "pundai", "thevidiya", "thevdiya", "sunni", "koothi",
  "gotha", "myru", "mayiru", "pooru", "poolu", "baadu", "lavada", "naaye", "naye",
  "ommala", "oombu", "umbu", "thayoli", "sootha", "soothu",
];
const TAMIL_SCRIPT = [
  "ஒத்தா", "ஓத்தா", "புண்டை", "தேவடியா", "சுன்னி", "கூதி", "மயிர்", "பூல்", "தாயோளி", "நாயே", "ஊம்பு", "சூத்து",
];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[0134557@$!]/g, (c) => LEET[c] ?? c)
    .replace(/(.)\1{2,}/g, "$1$1");
}

export function matchesBlocklist(input: string): boolean {
  const n = normalize(input);
  const squashed = n.replace(/[^a-z\u0B80-\u0BFF]/g, "");
  const words = n.split(/[^a-z\u0B80-\u0BFF]+/).filter(Boolean);
  for (const w of ENGLISH) {
    const nw = normalize(w);
    // Short or common-substring words only match whole words to avoid false hits.
    if (nw.length <= 4 || nw.includes(" ")) {
      if (nw.includes(" ") ? n.includes(nw) : words.includes(nw)) return true;
    } else if (squashed.includes(nw)) return true;
  }
  for (const w of TANGLISH) {
    if (w.length <= 5 ? words.includes(w) : squashed.includes(w)) return true;
  }
  for (const w of TAMIL_SCRIPT) if (input.includes(w)) return true;
  return false;
}
