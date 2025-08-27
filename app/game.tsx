import { Audio } from 'expo-av';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Text, TextInput, View } from 'react-native';
import questionsJson from '../assets/questions.json';
import OpponentsPanel from './components/OpponentsPanel';
import TimerBar from './components/TimerBar';
import { buildRevealOrder, maskAnswerBySet, normalizeTR } from './lib/text';

type Q = { id: number; clue: string; answer: string; letters: number };
const QUESTIONS: Q[] = (questionsJson as any) as Q[];

type Stage = 'LETTER' | 'ANSWER' | 'REVIEW' | 'DONE';

type Player = {
  id: string;
  name: string;
  isBot: boolean;
  stage: Stage;
  generalMs: number;  // 4 dk – yalnız LETTER'da akar
  answerMs: number;   // 30 sn – yalnız ANSWER'da akar
  reviewMs: number;   // 5 sn – REVIEW bekleme (senkron kapısı)
  revealedN: number;  // açılan harf sayısı
  score: number;      // toplam puan
  lastGained: number; // son sorudan +/− puan
  lastCorrect: boolean | null;
};

type BotProfile = 'aggressive' | 'balanced' | 'cautious';
type BotMeta = {
  profile: BotProfile;
  nextActionAt: number;
  revealInterval: number;
  revealTargetRatio: number;
  postFoundDelay: number;
  accuracy: number;   // ANSWER aşamasında doğru bilme ihtimali
  retryDelay: number; // yanlış deneme sonrası tekrar denemeye kadar bekleme
};

const TOTAL_GENERAL_MS = 4 * 60 * 1000;
const TOTAL_ANSWER_MS = 30 * 1000;
const REVIEW_MS = 5 * 1000;
const LETTER_POINT = 100;

export default function Game() {
  // ---- Parametreler
  const params = useLocalSearchParams<{ name?: string; bots?: string }>();
  const humanName = (params.name ?? 'Ben').toString();
  const botCount = Math.max(0, parseInt((params.bots ?? '2').toString(), 10) || 0);

  // ---- Global tur index'i (herkes aynı soruda)
  const [roundIndex, setRoundIndex] = useState(0); // 0..N-1
  const totalQ = QUESTIONS.length;
  const q = QUESTIONS[roundIndex];
  const totalLen = q?.letters ?? 0;

  // ---- Oyuncular
  const initialPlayers = useMemo<Player[]>(() => {
    const mk = (id: string, name: string, isBot: boolean): Player => ({
      id, name, isBot,
      stage: 'LETTER',
      generalMs: TOTAL_GENERAL_MS,
      answerMs: TOTAL_ANSWER_MS,
      reviewMs: REVIEW_MS,
      revealedN: 0,
      score: 0,
      lastGained: 0,
      lastCorrect: null,
    });
    const arr: Player[] = [mk('me', humanName, false)];
    for (let i = 1; i <= botCount; i++) arr.push(mk(`bot-${i}`, `Bot ${i}`, true));
    return arr;
  }, [humanName, botCount]);
  const [players, setPlayers] = useState<Player[]>(initialPlayers);
  const me = players[0];

  // ---- Oyun bitişi için: sonuçları burada topla, yönlendirmeyi effect yapsın
  const [finalScores, setFinalScores] = useState<{ name: string; score: number }[] | null>(null);
  const endedRef = useRef(false);

  // ---- Harf açılma sıraları & bot beyinleri
  const revealOrderRef = useRef<Record<string, number[]>>({});
  const botBrainRef = useRef<Record<string, BotMeta>>({});

  // Verilen tur için aktif oyuncuların reveal order'larını hazırla
  function prepareRevealOrdersForRound(r: number, base: Player[]) {
    const map: Record<string, number[]> = { ...revealOrderRef.current };
    const q = QUESTIONS[r];
    for (const p of base) {
      if (p.stage === 'DONE') continue;
      map[p.id] = buildRevealOrder(q.answer, q.letters);
    }
    revealOrderRef.current = map;
  }

  // İlk kurulum: reveal order + bot profilleri
  useEffect(() => {
    const now = Date.now();
    const map: Record<string, number[]> = {};
    const brains: Record<string, BotMeta> = {};
    const q = QUESTIONS[0];
    const rand = (n: number) => Math.random() * n;

    for (const p of players) {
      map[p.id] = buildRevealOrder(q.answer, q.letters);
      if (p.isBot) {
        // Profil ata
        const r = Math.random();
        const profile: BotProfile = r < 0.33 ? 'aggressive' : (r < 0.66 ? 'balanced' : 'cautious');
        // Profile göre parametreler
        let meta: BotMeta;
        if (profile === 'aggressive') {
          meta = {
            profile,
            nextActionAt: now + 600 + rand(400),
            revealInterval: 500 + rand(300),
            revealTargetRatio: 0.20 + rand(0.25), // %20–%45
            postFoundDelay: 600 + rand(600),
            accuracy: 0.75,
            retryDelay: 1000 + rand(1000),
          };
        } else if (profile === 'balanced') {
          meta = {
            profile,
            nextActionAt: now + 800 + rand(500),
            revealInterval: 700 + rand(400),
            revealTargetRatio: 0.40 + rand(0.20), // %40–%60
            postFoundDelay: 900 + rand(900),
            accuracy: 0.88,
            retryDelay: 1200 + rand(1200),
          };
        } else {
          meta = {
            profile,
            nextActionAt: now + 1000 + rand(500),
            revealInterval: 900 + rand(500),
            revealTargetRatio: 0.60 + rand(0.20), // %60–%80
            postFoundDelay: 1100 + rand(1100),
            accuracy: 0.95,
            retryDelay: 1500 + rand(1500),
          };
        }
        brains[p.id] = meta;
      }
    }
    revealOrderRef.current = map;
    botBrainRef.current = brains;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- İnsan için mask set
  const humanRevealSet = useMemo(
    () => new Set((revealOrderRef.current[me?.id] ?? []).slice(0, me?.revealedN ?? 0)),
    [me?.id, me?.revealedN]
  );

  // ---- TICK (200 ms): süreler, bot davranışı, senkron kapısı
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (tickRef.current) return;

    tickRef.current = setInterval(() => {
      // 1) Süreler ve botlar
      setPlayers(prev => {
        const now = Date.now();
        const next: Player[] = prev.map((p): Player => ({ ...p }));

        for (const p of next) {
          if (p.stage === 'DONE') continue;

          // Süre akışları
          if (p.stage === 'LETTER') {
            p.generalMs = Math.max(0, p.generalMs - 200);
            if (p.generalMs === 0) {
              p.stage = 'DONE'; // oyundan düştü; bariyer beklemez
              continue;
            }
          } else if (p.stage === 'ANSWER') {
            p.answerMs = Math.max(0, p.answerMs - 200);
            if (p.answerMs === 0) {
              // CEZA: o an alabileceği puanın negatifi
              const potential = Math.max(0, (totalLen - p.revealedN) * LETTER_POINT);
              p.lastCorrect = false;
              p.lastGained = -potential;
              p.score += p.lastGained;
              p.reviewMs = REVIEW_MS;
              p.stage = 'REVIEW';
            }
          } else if (p.stage === 'REVIEW') {
            p.reviewMs = Math.max(0, p.reviewMs - 200);
          }

          // Bot davranışı
          if (p.isBot) {
            const brain = botBrainRef.current[p.id];
            if (!brain) continue;

            // LETTER: harf aç ya da "Cevabı Buldum"
            if (p.stage === 'LETTER' && now >= brain.nextActionAt) {
              const ratio = totalLen === 0 ? 1 : p.revealedN / totalLen;
              if (ratio < brain.revealTargetRatio) {
                p.revealedN = Math.min(totalLen, p.revealedN + 1);
                if (p.revealedN >= totalLen) {
                  p.lastCorrect = false;
                  p.lastGained = 0;
                  p.stage = 'REVIEW';
                  p.reviewMs = REVIEW_MS;
                }
              } else {
                p.stage = 'ANSWER';
                p.answerMs = TOTAL_ANSWER_MS;
                brain.nextActionAt = now + brain.postFoundDelay;
              }
              brain.nextActionAt = now + brain.revealInterval;
            }

            // ANSWER: doğru/yanlış denemesi
            if (p.stage === 'ANSWER' && now >= brain.nextActionAt) {
              if (Math.random() < brain.accuracy) {
                const gained = Math.max(0, (totalLen - p.revealedN) * LETTER_POINT);
                p.lastCorrect = true;
                p.lastGained = gained;
                p.score += gained;
                p.stage = 'REVIEW';
                p.reviewMs = REVIEW_MS;
                brain.nextActionAt = now + brain.revealInterval;
              } else {
                // yanlış deneme: süre akmaya devam, tekrar dene
                brain.nextActionAt = now + brain.retryDelay;
              }
            }
          }
        }

        return next;
      });

      // 2) Senkron geçiş kapısı (aktiflerin hepsi READY mi?)
      setPlayers(prev => {
        const active = prev.filter(p => p.stage !== 'DONE');
        const allReady = active.length === 0 || active.every(p => p.stage === 'REVIEW' && p.reviewMs <= 0);
        if (!allReady) return prev;

        // Son turun sonu -> sonuç (YÖNLENDİRMEYİ BURADA DEĞİL, EFFECT'TE YAPACAĞIZ)
        if (roundIndex >= totalQ - 1) {
          if (!endedRef.current) {
            endedRef.current = true;
            const scores = prev.map(p => ({
              name: p.name + (p.isBot ? ' 🤖' : ''),
              score: p.score
            }));
            setFinalScores(scores);
          }
          return prev;
        }

        // Bir sonraki tur: HERKES birlikte
        const nr = roundIndex + 1;
        const updated: Player[] = prev.map((p): Player => {
          if (p.stage === 'DONE') return p;
          return {
            ...p,
            stage: 'LETTER' as Stage,
            revealedN: 0,
            answerMs: TOTAL_ANSWER_MS,
            reviewMs: REVIEW_MS,
          };
        });
        prepareRevealOrdersForRound(nr, updated);
        setRoundIndex(nr);
        return updated;
      });
    }, 200);

    return () => {
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
  }, [roundIndex, totalLen, totalQ]);

  // ---- Son 10 sn gerilim sesi (sadece insan, ANSWER aşamasında)
  const tenseRef = useRef<{ sound: Audio.Sound | null; started: boolean }>({ sound: null, started: false });
  useEffect(() => {
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    }).catch(() => {});
  }, []);
  useEffect(() => {
    let mounted = true;

    const start = async () => {
      if (tenseRef.current.started) return;
      try {
        const { sound } = await Audio.Sound.createAsync(
          require('../assets/sounds/tense.mp3'),
          { isLooping: true, volume: 0.6, shouldPlay: true }
        );
        if (!mounted) {
          await sound.unloadAsync().catch(() => {});
          return;
        }
        tenseRef.current.sound = sound;
        tenseRef.current.started = true;
      } catch {}
    };
    const stop = async () => {
      try {
        if (tenseRef.current.sound) {
          await tenseRef.current.sound.stopAsync().catch(() => {});
          await tenseRef.current.sound.unloadAsync().catch(() => {});
        }
      } finally {
        tenseRef.current.sound = null;
        tenseRef.current.started = false;
      }
    };

    if (me?.stage === 'ANSWER' && me?.answerMs > 0 && me?.answerMs <= 10_000) {
      start();
    } else {
      stop();
    }
    return () => { mounted = false; };
  }, [me?.stage, me?.answerMs]);

  // ---- Oyun bittiğinde sonuç ekranına yönlendir (render dışında!)
  useEffect(() => {
    if (finalScores) {
      router.replace({
        pathname: '/result',
        params: { scores: encodeURIComponent(JSON.stringify(finalScores)) }
      });
    }
  }, [finalScores]);

  // ---- İnsan aksiyonları
  const [answer, setAnswer] = useState('');
  const handleReveal = () => {
    if (me.stage !== 'LETTER') return;
    setPlayers(prev => prev.map(p => {
      if (p.id !== 'me') return p;
      const nx: Player = { ...p };
      nx.revealedN = Math.min(totalLen, nx.revealedN + 1);
      if (nx.revealedN >= totalLen) {
        nx.lastCorrect = false; nx.lastGained = 0;
        nx.reviewMs = REVIEW_MS; nx.stage = 'REVIEW';
      }
      return nx;
    }));
  };
  const handleFound = () => {
    if (me.stage !== 'LETTER') return;
    setAnswer('');
    setPlayers(prev => prev.map(p => p.id === 'me' ? ({ ...p, stage: 'ANSWER', answerMs: TOTAL_ANSWER_MS }) as Player : p));
  };
  const handleSubmit = () => {
    if (me.stage !== 'ANSWER') return;
    const correct = normalizeTR(answer) === normalizeTR(q.answer);
    if (correct) {
      const gained = Math.max(0, (totalLen - me.revealedN) * LETTER_POINT);
      setPlayers(prev => prev.map(p => {
        if (p.id !== 'me') return p;
        const nx: Player = { ...p };
        nx.lastCorrect = true; nx.lastGained = gained; nx.score += gained;
        nx.stage = 'REVIEW'; nx.reviewMs = REVIEW_MS;
        return nx;
      }));
      setAnswer('');
    } else {
      Alert.alert('Yanlış', 'Tekrar deneyebilirsin (süre akıyor).');
    }
  };

  if (!q) {
    return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text>Soru bulunamadı.</Text></View>;
  }

  // ---- UI
  const ms = (v: number) => {
    const s = Math.max(0, Math.ceil(v / 1000));
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const ss = (s % 60).toString().padStart(2, '0');
    return `${m}:${ss}`;
  };

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      {/* Üst bilgi (global tur) */}
      <Text style={{ fontSize: 18, fontWeight: '700' }}>Soru {roundIndex + 1} / {totalQ}</Text>
      <Text>Genel süren: {ms(me.generalMs)}</Text>
      <Text style={{ marginTop: 4 }}>{q.clue}</Text>

      {/* Maskeleme */}
      <View style={{ paddingVertical: 16 }}>
        <Text style={{ fontSize: 28, letterSpacing: 2 }}>
          {maskAnswerBySet(q.answer, totalLen, humanRevealSet)}
        </Text>
        <Text style={{ color: '#666' }}>Harf sayısı: {totalLen}</Text>
      </View>

      {/* İnsan aksiyonları */}
      {me.stage === 'LETTER' && (
        <View style={{ gap: 8 }}>
          <Button title="Harf Al" onPress={handleReveal} />
          <Button title="Cevabı Buldum" onPress={handleFound} />
          <Text style={{ color: '#666' }}>Bu aşamada sadece harf alabilirsin.</Text>
        </View>
      )}

      {me.stage === 'ANSWER' && (
        <View style={{ gap: 8 }}>
          <TimerBar totalMs={TOTAL_ANSWER_MS} leftMs={me.answerMs} />
          <TextInput
            placeholder="Cevabı yaz…"
            value={answer}
            onChangeText={setAnswer}
            autoCapitalize="characters"
            style={{ borderWidth: 1, borderColor: '#ccc', padding: 10, borderRadius: 8 }}
          />
          <Button title="Cevabı Gönder" onPress={handleSubmit} />
          <Text style={{ color: '#666' }}>Bu aşamada harf alamazsın.</Text>
        </View>
      )}

      {me.stage === 'REVIEW' && (
        <View style={{ padding: 12, borderWidth: 1, borderColor: '#eee', borderRadius: 8, gap: 6 }}>
          <Text style={{ fontWeight: '700' }}>
            {me.lastGained > 0 ? 'Doğru ✅' : me.lastGained < 0 ? 'Süre Doldu ❌ (Ceza)' : 'Yanlış / Puan Yok ❌'}
          </Text>
          <Text>Doğru cevap: {q.answer}</Text>
          <Text>
            Bu sorudan:{' '}
            <Text style={{ fontWeight: '700', color: me.lastGained > 0 ? '#2e7d32' : (me.lastGained < 0 ? '#c62828' : '#666') }}>
              {me.lastGained >= 0 ? `+${me.lastGained}` : `${me.lastGained}`} puan
            </Text>
          </Text>
          <Text>Toplam puan: {me.score}</Text>
          <TimerBar totalMs={REVIEW_MS} leftMs={me.reviewMs} />
          <Text style={{ color: '#666' }}>Tüm oyuncular hazır olunca sonraki soruya geçilecek…</Text>
          <Text style={{ color: '#666' }}>(Senin bekleme süren: {Math.ceil(me.reviewMs / 1000)} sn)</Text>
          <Button
            title="Hemen Geç (ben hazırım)"
            onPress={() => setPlayers(prev => prev.map(p => p.id === 'me' ? ({ ...p, reviewMs: 0 }) as Player : p))}
          />
        </View>
      )}

      {/* Rakip paneli – soru numarası global roundIndex'ten */}
      <View style={{ marginTop: 12 }}>
        <OpponentsPanel
          players={players.map(p => {
            const brain = botBrainRef.current[p.id];
            const tag =
              p.isBot && brain
                ? (brain.profile === 'aggressive' ? 'Atak' : brain.profile === 'balanced' ? 'Dengeli' : 'Temkinli')
                : undefined;
            return {
              id: p.id,
              name: p.name,
              isBot: p.isBot,
              stage: p.stage,
              score: p.score,
              generalMs: p.generalMs,
              reviewMs: p.reviewMs,
              tag,
            };
          })}
          humanId={me.id}
          total={totalQ}
          roundIndex={roundIndex}
        />
      </View>
    </View>
  );
}
