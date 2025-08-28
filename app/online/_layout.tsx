import { Stack } from 'expo-router';

export default function OnlineLayout() {
  return (
    <Stack screenOptions={{ headerTitle: 'Online' }}>
      {/* İstersen başlıkları burada özelleştirirsin */}
      <Stack.Screen name="index" options={{ title: 'Online Oyun' }} />
      <Stack.Screen name="room"  options={{ title: 'Oda' }} />
    </Stack>
  );
}
