import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Button, Text, TextInput, View } from 'react-native';
import { ensureAnonAuth, supabase } from '../lib/supabase';

export default function OnlineHome() {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  async function createRoom() {
    try {
      await ensureAnonAuth();
      const { data, error } = await supabase.rpc('fn_create_room', { p_name: name || 'Ben', p_total_rounds: 14 });
      if (error) throw error;
      const { room_id, code: roomCode } = (data as any)[0];
      Alert.alert('Oda Oluşturuldu', `Kod: ${roomCode}`);
      router.push({ pathname: '/online/room', params: { roomId: room_id } });
    } catch (e:any) { Alert.alert('Hata', e.message || 'Oda oluşturulamadı'); }
  }

  async function joinRoom() {
    try {
      await ensureAnonAuth();
      const { data, error } = await supabase.rpc('fn_join_room', { p_code: code.trim().toUpperCase(), p_name: name || 'Oyuncu' });
      if (error) throw error;
      const { room_id } = (data as any)[0];
      router.push({ pathname: '/online/room', params: { roomId: room_id } });
    } catch (e:any) { Alert.alert('Hata', e.message || 'Odaya katılamadın'); }
  }

  return (
    <View style={{ flex:1, padding:16, gap:12 }}>
      <Text style={{ fontSize:20, fontWeight:'700' }}>Online Oyun</Text>

      <Text>Adın</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Adını yaz"
        style={{ borderWidth:1, borderColor:'#ccc', borderRadius:8, padding:10 }} />

      <Button title="Oda Oluştur (Host)" onPress={createRoom} />

      <View style={{ height:16 }} />

      <Text>Oda Kodu ile Katıl</Text>
      <TextInput value={code} onChangeText={setCode} placeholder="Örn: A1B2C3" autoCapitalize="characters"
        style={{ borderWidth:1, borderColor:'#ccc', borderRadius:8, padding:10 }} />
      <Button title="Koda Katıl" onPress={joinRoom} />
    </View>
  );
}
