import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Button, ScrollView, Text, View } from 'react-native';
import { clearHighScores, getHighScores, HighScore } from './lib/storage';

export default function HighScores() {
  const [scores, setScores] = useState<HighScore[]>([]);

  async function load() {
    const list = await getHighScores();
    setScores(list);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <View style={{ flex:1, padding:16, gap:12 }}>
      <Text style={{ fontSize:22, fontWeight:'700' }}>Yüksek Skorlar</Text>

      <ScrollView style={{ flex:1 }}>
        {scores.length === 0 && <Text style={{ color:'#666' }}>Henüz kayıt yok.</Text>}
        {scores.map((s, i) => {
          const dt = new Date(s.date).toLocaleString('tr-TR');
          return (
            <View key={s.name + s.date + i} style={{ padding:10, borderWidth:1, borderColor:'#eee', borderRadius:8, marginBottom:8 }}>
              <Text style={{ fontWeight:'700' }}>{i+1}. {s.name}</Text>
              <Text>Puan: {s.score}</Text>
              <Text style={{ color:'#666' }}>Tarih: {dt}</Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ flexDirection:'row', gap:8 }}>
        <Button title="Yenile" onPress={load} />
        <Button
          title="Hepsini Sil"
          onPress={async () => { await clearHighScores(); await load(); }}
          color="#c62828"
        />
        <Button title="Geri" onPress={() => router.back()} />
      </View>
    </View>
  );
}
