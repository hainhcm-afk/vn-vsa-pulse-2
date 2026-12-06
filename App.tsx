import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { VN_COLORS } from './src/constants/theme';

const AppTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: VN_COLORS.bgPrimary,
    card: VN_COLORS.bgCard,
    text: VN_COLORS.textPrimary,
    border: VN_COLORS.border,
    primary: VN_COLORS.up,
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer theme={AppTheme}>
        <StatusBar style="light" backgroundColor={VN_COLORS.bgPrimary} />
        <RootNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
