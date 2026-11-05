const invisibleCharacters = /[\s\p{Cc} ​-‍⁠﻿⠀　]/gu;

export function visibleLength(value: string): number {
  return value.replace(invisibleCharacters, '').length;
}
