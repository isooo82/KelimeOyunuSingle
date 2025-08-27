import React from 'react';
import { View } from 'react-native';

export default function TimerBar({ totalMs, leftMs }: { totalMs: number; leftMs: number }) {
  const pct = Math.max(0, Math.min(1, leftMs / totalMs));
  const barColor = leftMs <= 10_000 ? '#e53935' : '#43a047'; // son 10 sn kırmızı
  return (
    <View style={{ height: 10, backgroundColor: '#ddd', borderRadius: 6, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: barColor }} />
    </View>
  );
}
