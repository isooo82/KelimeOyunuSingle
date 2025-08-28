// app/online/room.tsx
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Button, ScrollView, Text, View } from 'react-native';
import { ensureAnonAuth, supabase } from '../lib/supabase';

type Room = {
  id: string;
  code: string;
  status: 'lobby' | 'playing' | 'ended';
  round_index: number;
  total_rounds: number;
  host_user_id: string;
};
type Player = {
  id: string;
  name: string;
  is_bot: boolean;
  stage: 'LETTER' | 'ANSWER' | 'REVIEW' | 'DONE';
  score: number;
  ready_next: boolean;
  user_id: string;
};

export default function RoomScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // listeyi çekmek için küçük yardımcı
  async function reloadPlayers() {
    const { data, error } = await supabase
      .from('players')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true });
    if (error) setErr((e) => (e ? e + '\n' : '') + error.message);
    setPlayers((data as any) ?? []);
  }

  useEffect(() => {
    let chRooms: any, chPlayers: any;

    (async () => {
      await ensureAnonAuth();

      const { data: u } = await supabase.auth.getUser();
      setMyUserId(u.user?.id ?? null);

      // ilk çekiş
      const { data: r, error: er } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();
      if (er) setErr('rooms select: ' + er.message);
      setRoom(r as any);

      await reloadPlayers();

      // realtime: room
      chRooms = supabase
        .channel(`rooms-${roomId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
          (payload) => setRoom(payload.new as any)
        )
        .subscribe();

      // realtime: players
      chPlayers = supabase
        .channel(`players-${roomId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${roomId}` },
          async () => {
            await reloadPlayers();
          }
        )
        .subscribe();
    })();

    return () => {
      if (chRooms) supabase.removeChannel(chRooms);
      if (chPlayers) supabase.removeChannel(chPlayers);
    };
  }, [roomId]);

  const iAmHost = !!room && !!myUserId && room.host_user_id === myUserId;

  // Host "başlat" tıklar
  async function startGame() {
    try {
      await ensureAnonAuth();
      const { error } = await supabase.rpc('fn_start_game', { p_room_id: roomId });
      if (error) throw error;
      // ileride burada online game ekranına yönlendiririz.
    } catch (e: any) {
      Alert.alert('Hata', e.message || 'Başlatılamadı');
    }
  }

  // Host bot ekler
  async function addBots(n: number) {
    try {
      await ensureAnonAuth();
      const { error } = await supabase.rpc('fn_add_bots', { p_room_id: roomId, p_count: n });
      if (error) throw error;
    } catch (e: any) {
      Alert.alert('Hata', e.message || 'Bot eklenemedi');
    }
  }

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      {!room ? (
        <View>
          <Text>Oda yükleniyor…</Text>
          {err && <Text style={{ color: '#c62828', marginTop: 8 }}>Hata: {err}</Text>}
        </View>
      ) : (
        <>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>
            Oda Kodu: {room.code} • Durum: {room.status.toUpperCase()}
          </Text>
          <Text>Tur: {room.round_index + 1} / {room.total_rounds}</Text>
          <Text>Host: {iAmHost ? 'SEN' : 'başkası'}</Text>

          <Text style={{ marginTop: 8, fontWeight: '700' }}>Oyuncular</Text>
          <ScrollView style={{ flex: 1 }}>
            {players.map((p) => (
              <View
                key={p.id}
                style={{
                  padding: 10,
                  borderWidth: 1,
                  borderColor: '#eee',
                  borderRadius: 8,
                  marginBottom: 8,
                }}
              >
                <Text style={{ fontWeight: '700' }}>
                  {p.name}
                  {p.is_bot ? ' 🤖' : ''}
                  {p.user_id === myUserId ? ' (sen)' : ''}
                </Text>
                <Text>Durum: {p.stage}</Text>
                <Text>Puan: {p.score}</Text>
                <Text>Devam: {p.ready_next ? '✅' : '⏳'}</Text>
              </View>
            ))}
          </ScrollView>

          {/* Alt butonlar */}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button title="Ana Ekran" onPress={() => router.replace('/')} />

            {iAmHost && room.status === 'lobby' && (
              <>
                <Button title="Oyunu Başlat (Host)" onPress={startGame} />
                <Button title="Bot Ekle (1)" onPress={() => addBots(1)} />
                <Button title="Bot Ekle (3)" onPress={() => addBots(3)} />
              </>
            )}
          </View>
        </>
      )}
    </View>
  );
}
