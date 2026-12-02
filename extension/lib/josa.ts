// 받침 따라 조사 고르기: josa("페이지", "이", "가") → "가". 한글이 아니면 둘 다 ("이(가)")
export function josa(word: string, withFinal: string, withoutFinal: string): string {
  const c = (word.trim().slice(-1).charCodeAt(0) || 0) - 0xac00;
  if (c < 0 || c > 11171) return `${withFinal}(${withoutFinal})`;
  return c % 28 ? withFinal : withoutFinal;
}

/** '로/으로': 받침이 있으면(ㄹ 받침 빼고) '으로'. 한글이 아니면 "(으)로" */
export function euro(word: string): string {
  const c = word.trim().charCodeAt(word.trim().length - 1) - 0xac00;
  if (c < 0 || c > 11171) return "(으)로";
  return c % 28 === 0 || c % 28 === 8 ? "로" : "으로";
}
