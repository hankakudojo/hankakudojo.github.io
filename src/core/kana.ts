// Name search that accepts hiragana for katakana names (「るいーじ」 finds ルイージ)

export function toKatakana(text: string): string {
  return text.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

// Width, case, kana and separators folded away
export function searchKey(text: string): string {
  return toKatakana(text.normalize("NFKC")).toLowerCase().replace(/[\s・.&＆]/g, "");
}

export function matches(name: string, query: string): boolean {
  const q = searchKey(query);
  return q === "" || searchKey(name).includes(q);
}
