import React from 'react';
import { Text, View } from 'react-native';

type Stage = 'LETTER' | 'ANSWER' | 'REVIEW' | 'DONE';
type PlayerView = {
  id: string;
  name: string;
  isBot: boolean;
  stage: Stage;
  score: number;
  generalMs: number;
  reviewMs?: number;
  tag?: string; // Yeni: bot profili etiketi (Atak/Dengeli/Temkinli)
};

const ms = (v: number) => {
  const s = Math.max(0, Math.ceil(v / 1000));
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const ss = (s % 60).toString().padStart(2, '0');
  return `${m}:${ss}`;
};

export default function OpponentsPanel({
  players, humanId, total, roundIndex
}: { players: PlayerView[]; humanId: string; total: number; roundIndex: number }) {
  return (
    <View style={{ padding: 8, backgroundColor: '#f7f7f7', borderRadius: 10, gap: 8 }}>
      <Text style={{ fontWeight: '700' }}>Oyuncular</Text>
      {players.filter(p => p.id !== humanId).map(p => {
        let stageLabel = '';
        if (p.stage === 'LETTER') stageLabel = 'Harf aşamasında';
        else if (p.stage === 'ANSWER') stageLabel = 'Cevap veriyor';
        else if (p.stage === 'REVIEW') stageLabel = (p.reviewMs && p.reviewMs <= 0) ? 'Bekliyor (sonraki soru)' : 'Özet';
        else stageLabel = 'Bitti';

        return (
          <View key={p.id} style={{ padding: 8, borderWidth: 1, borderColor: '#eee', borderRadius: 8 }}>
            <Text style={{ fontWeight: '700' }}>
              {p.name}{p.isBot ? ' 🤖' : ''} {p.tag ? `• ${p.tag}` : ''}
            </Text>
            <Text>Durum: {stageLabel}</Text>
            <Text>Soru: {roundIndex + 1} / {total}</Text>
            <Text>Genel süre: {ms(p.generalMs)}</Text>
            <Text>Puan: {p.score}</Text>
          </View>
        );
      })}
    </View>
  );
}
