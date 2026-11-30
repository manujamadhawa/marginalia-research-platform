export function toRoman(num) {
  if (!num || num < 1) return 'I';
  const numerals = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I']
  ];
  let n = Math.floor(num);
  let out = '';
  for (const [val, sym] of numerals) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function getCatchword(nextPassage) {
  if (!nextPassage?.content_text) return 'FINIS';
  const match = nextPassage.content_text.trim().match(/^([A-Za-z0-9'’-]+)/);
  return match ? match[1] : 'FINIS';
}
