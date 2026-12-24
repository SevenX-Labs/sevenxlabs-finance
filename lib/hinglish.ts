/**
 * Hindi speech as people type it in chats: "लॉगिन पेज नहीं खुल रहा" becomes
 * "login page nahi khul raha". Speech recognition writes Hindi in Devanagari,
 * English words included. Latin text passes through unchanged.
 */

/** Words that letter-by-letter spelling gets wrong, mostly English ones. */
const WORDS: Record<string, string> = Object.fromEntries(
  `में mein|हमें hume|चाहिए chahiye|यहाँ yahan|यहां yahan|वहाँ wahan|वहां wahan|नहीं nahi|यह yeh|ये ye|वह woh|वो woh|हूँ hoon|हूं hoon|क्या kya|पे pe|जल्दी jaldi|ज़्यादा zyada|ज्यादा zyada
अर्जेंट urgent|पेज page|पेमेंट payment|वेबसाइट website|साइट site|ऐप app|एप app|लॉगिन login|लॉगइन login|लोगिन login|लॉगआउट logout
बटन button|मोबाइल mobile|फोन phone|फ़ोन phone|कलर color|इमेज image|फोटो photo|फ़ोटो photo|वीडियो video|लोगो logo|मेनू menu|मेन्यू menu
चेंज change|अपडेट update|डिलीट delete|ऐड add|एड add|प्रॉब्लम problem|प्रॉब्लेम problem|एरर error|इशू issue|इश्यू issue|बग bug|फीचर feature
प्लीज please|प्लीज़ please|सर sir|नंबर number|नम्बर number|ईमेल email|मैसेज message|पासवर्ड password|यूजर user|यूज़र user|ऑर्डर order|कार्ट cart
प्रोडक्ट product|प्राइस price|डिजाइन design|डिज़ाइन design|होम home|स्क्रीन screen|स्क्रीनशॉट screenshot|फाइल file|फ़ाइल file|अपलोड upload|डाउनलोड download
लिंक link|ओपन open|क्लोज close|सेव save|सबमिट submit|फॉर्म form|फ़ॉर्म form|टेक्स्ट text|साइज size|साइज़ size|बैनर banner|कस्टमर customer|क्लाइंट client
डेट date|टाइम time|आज aaj|वर्क work|वर्किंग working|नोटिफिकेशन notification|सर्वर server|स्लो slow|फास्ट fast|टेस्ट test|चेक check|फिक्स fix|डैशबोर्ड dashboard`
    .split(/[|\n]/)
    .map((pair) => pair.split(" "))
);

const CONSONANTS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n",
  ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", ळ: "l", व: "v",
  श: "sh", ष: "sh", स: "s", ह: "h",
};
/** Consonants whose sound a dot below changes */
const DOTTED: Record<string, string> = { ज: "z", फ: "f", ड: "d", ढ: "dh", क: "q" };
const SIGNS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "े": "e", "ै": "ai",
  "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e", "ॆ": "e", "ॊ": "o",
};
const VOWELS: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "i", उ: "u", ऊ: "u", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o",
  औ: "au", ऑ: "o", ऍ: "e", ऎ: "e", ऒ: "o",
};
const VIRAMA = "्";
const DOT = "़";

interface Sound {
  consonant: string;
  vowel: string;
  /** The "a" every consonant has until something replaces it */
  inherent: boolean;
  nasal: boolean;
  /** Joined to the consonant before it */
  joined: boolean;
}

function spell(word: string): string {
  const sounds: Sound[] = [];
  let joined = false;
  for (const char of word) {
    const last = sounds.at(-1);
    if (CONSONANTS[char]) {
      sounds.push({ consonant: CONSONANTS[char], vowel: "a", inherent: true, nasal: false, joined });
      joined = false;
    } else if (VOWELS[char]) {
      sounds.push({ consonant: "", vowel: VOWELS[char], inherent: false, nasal: false, joined: false });
    } else if (!last) {
      continue;
    } else if (SIGNS[char]) {
      last.vowel = SIGNS[char];
      last.inherent = false;
    } else if (char === VIRAMA) {
      last.vowel = "";
      last.inherent = false;
      joined = true;
    } else if (char === DOT) {
      const plain = Object.keys(DOTTED).find((c) => CONSONANTS[c] === last.consonant);
      if (plain) last.consonant = DOTTED[plain];
    } else if (char === "ं" || char === "ँ") {
      last.nasal = true;
    }
  }

  // The "a" is not spoken at the end of a word, or between two spoken vowels
  for (let i = sounds.length - 1; i > 0; i--) {
    const s = sounds[i];
    if (!s.inherent || s.nasal) continue;
    const next = sounds[i + 1];
    const silent = next
      ? !s.joined && sounds[i - 1].vowel !== "" && next.consonant !== "" && next.vowel !== ""
      : !(s.joined && /^[yrv]$/.test(s.consonant));
    if (silent) s.vowel = "";
  }

  return sounds
    .map((s, i) => {
      const next = sounds[i + 1];
      const vowel = s.vowel === "aa" && !next && s.consonant && !s.nasal ? "a" : s.vowel;
      const nasal = s.nasal ? (/^[pbm]/.test(next?.consonant ?? "") ? "m" : "n") : "";
      return s.consonant + vowel + nasal;
    })
    .join("");
}

export function toHinglish(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/।/g, ".")
    .replace(/[\u0900-\u0963\u0970-\u097f]+/g, (word) => LOOKUP.get(word.normalize("NFD")) ?? spell(word.normalize("NFD")));
}

/** Dotted letters can be written in two ways, so both sides use the longer one. */
const LOOKUP = new Map(Object.entries(WORDS).map(([hindi, latin]) => [hindi.normalize("NFD"), latin]));
