import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Kelime Oyunu' }} />
      <Stack.Screen name="game" options={{ title: 'Oyun' }} />
      <Stack.Screen name="result" options={{ title: 'Sonuç' }} />
    </Stack>
  );
}
