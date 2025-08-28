import AsyncStorage from '@react-native-async-storage/async-storage';

const HS_KEY = 'kelimeoyunu.highscores.v1';

export type HighScore = {
  name: string;     // oyuncu adı (insan)
  score: number;    // puan
  date: number;     // epoch ms
};

export async function getHighScores(): Promise<HighScore[]> {
  try {
    const raw = await AsyncStorage.getItem(HS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr as HighScore[] : [];
  } catch {
    return [];
  }
}

export async function addHighScore(entry: HighScore): Promise<void> {
  const list = await getHighScores();
  // Aynı gün aynı isimden çok kayıt varsa en yükseği kalsın (basit temizlik)
  const filtered = list.filter(
    x => !(x.name === entry.name && new Date(x.date).toDateString() === new Date(entry.date).toDateString())
  );
  const next = [...filtered, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 20); // en iyi 20 kaydı tut
  await AsyncStorage.setItem(HS_KEY, JSON.stringify(next));
}

export async function clearHighScores(): Promise<void> {
  await AsyncStorage.removeItem(HS_KEY);
}
