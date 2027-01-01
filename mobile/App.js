import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DMSerifDisplay_400Regular } from '@expo-google-fonts/dm-serif-display/400Regular';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';

// Written as two plain requires so each APK contains only its own screens.
let Root;
if (process.env.EXPO_PUBLIC_APP_VARIANT === 'admin') {
  Root = require('./src/admin/AdminApp').default;
} else {
  Root = require('./src/farmer/FarmerApp').default;
}

export default function App() {
  const [ready, fontError] = useFonts({
    DMSerifDisplay_400Regular, PlusJakartaSans_400Regular, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold,
  });
  if (!ready && !fontError) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Root />
    </SafeAreaProvider>
  );
}
