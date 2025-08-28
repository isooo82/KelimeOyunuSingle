import { router } from 'expo-router';
import React, { useState } from 'react';
import { Button, Text, TextInput, View } from 'react-native';

export default function Home() {
  const [name, setName] = useState('Ben');
  const [bots, setBots] = useState(2);

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: '700' }}>Kelime Oyunu</Text>

      <View style={{ gap: 6 }}>
        <Text>İsmin</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={{ borderWidth: 1, borderColor: '#ccc', padding: 10, borderRadius: 8 }}
        />
      </View>

      <View style={{ gap: 6 }}>
        <Text>Bot sayısı: {bots}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="-" onPress={() => setBots(Math.max(0, bots - 1))} />
          <Button title="+" onPress={() => setBots(bots + 1)} />
        </View>
      </View>

      <Button
        title="Oyunu Başlat"
        onPress={() => router.push({ pathname: '/game', params: { name, bots: String(bots) } })}
      />

      <View style={{ height:8 }} />
      <Button title="Yüksek Skorlar" onPress={() => router.push('/highscores')} />

      <View style={{ height:8 }} />
      <Button title="Online Oyna (Beta)" onPress={() => router.push('/online')} />

    </View>
  );
}
