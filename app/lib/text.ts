// TR büyük/küçük ve diakritik temizliği
export const normalizeTR = (s: string) =>
  s.normalize('NFKD')
    .replace(/\p{Diacritic}+/gu, '')
    .toLocaleUpperCase('tr-TR')
    .replace(/\s+/g, ' ')
    .trim();

const isLetter = (ch: string) => /\p{L}/u.test(ch);

// CEVAP MASKELEME (rastgele açılan harflerle)
// revealSet: cevap stringi içindeki AÇILMIŞ harflerin indeksleri (0..answer.length-1)
export const maskAnswerBySet = (answer: string, totalLen: number, revealSet: Set<number>) => {
  const chars = [...answer];
  let out = '';
  let letterCount = 0;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (isLetter(ch)) {
      // Açıldıysa gerçek harf, açılmadıysa '-'
      out += revealSet.has(i) ? ch : '-';
      letterCount++;
    } else {
      // boşluk/noktalama göster
      out += ch;
    }
  }

  // Gerçek harf sayısı totalLen'den azsa sonda '-' ile doldur
  if (letterCount < totalLen) {
    out += '-'.repeat(totalLen - letterCount);
  }
  return out;
};

// Bu sorudaki harflerin indekslerini (cevap stringi içindeki pozisyonlar) döndür
export const letterIndices = (answer: string) => {
  const idxs: number[] = [];
  [...answer].forEach((ch, i) => { if (isLetter(ch)) idxs.push(i); });
  return idxs;
};

// Fisher–Yates ile karıştır, sonra totalLen kadar kes
export const buildRevealOrder = (answer: string, totalLen: number) => {
  const arr = letterIndices(answer);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, Math.min(totalLen, arr.length)); // açılma sırası
};
