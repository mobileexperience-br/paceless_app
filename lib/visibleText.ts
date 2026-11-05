const invisibleCharacters = /[\s\p{Cc}\p{Cf}\p{Mn}⠀ㅤ]/gu;

export function visibleLength(value: string): number {
  return value.replace(invisibleCharacters, '').length;
}
