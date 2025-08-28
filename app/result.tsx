import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect } from 'react';
import { Button, Text, View } from 'react-native';
import { addHighScore } from './lib/storage';

type Row = { name: string; score: number };

export default function Result() {
  const p = useLocalSearchParams<{ scores?: string; score?: string }>();

  let rows: Row[] = [];
  if (p.scores) {
    try { rows = JSON.parse(decodeURIComponent(p.scores)); } catch {}
  } else if (p.score) {
    rows = [{ name: 'Sen', score: Number(p.score) || 0 }];
  }

  const sorted = [...rows].sort((a, b) => b.score - a.score);

  // İnsan oyuncuyu tespit et (🤖 içermeyen satır)
  const human = sorted.find(r => !r.name.includes('🤖')) ?? sorted[0];

  // İlk render sonrası: skoru kaydet
  useEffect(() => {
    if (human) {
      addHighScore({ name: human.name.replace(' (ben)', ''), score: human.score, date: Date.now() })
        .catch(() => {});
    }
  }, [human?.name, human?.score]);

  return (
    <View style={{ flex:1, padding:16, gap:12 }}>
      <Text style={{ fontSize:22, fontWeight:'700' }}>Sonuçlar</Text>
      {sorted.map((r, i) => (
        <View key={r.name + i} style={{ padding:10, borderWidth:1, borderColor:'#eee', borderRadius:8, marginBottom:8 }}>
          <Text style={{ fontWeight:'700' }}>{i+1}. {r.name}</Text>
          <Text>Puan: {r.score}</Text>
        </View>
      ))}
      <View style={{ flexDirection:'row', gap:8 }}>
        <Button title="Ana Ekran" onPress={() => router.replace('/')} />
        <Button title="Yüksek Skorlar" onPress={() => router.push('/highscores')} />
      </View>
    </View>
  );
}
