import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Button, Text, View } from 'react-native';

export default function Result() {
  const p = useLocalSearchParams<{ scores?: string; score?: string }>();

  let rows: { name: string; score: number }[] = [];
  if (p.scores) {
    try { rows = JSON.parse(decodeURIComponent(p.scores)); } catch {}
  } else if (p.score) {
    rows = [{ name: 'Sen', score: Number(p.score) || 0 }];
  }

  const sorted = [...rows].sort((a, b) => b.score - a.score);

  return (
    <View style={{ flex:1, padding:16, gap:12 }}>
      <Text style={{ fontSize:22, fontWeight:'700' }}>Sonuçlar</Text>
      {sorted.map((r, i) => (
        <View key={r.name + i} style={{ padding:10, borderWidth:1, borderColor:'#eee', borderRadius:8, marginBottom:8 }}>
          <Text style={{ fontWeight:'700' }}>{i+1}. {r.name}</Text>
          <Text>Puan: {r.score}</Text>
        </View>
      ))}
      <Button title="Ana Ekrana Dön" onPress={() => router.replace('/')} />
    </View>
  );
}
