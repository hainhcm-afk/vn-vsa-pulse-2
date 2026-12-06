import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { VN_COLORS } from '../constants/theme';
import { MarketScreen } from '../screens/MarketScreen';
import { ChartScreen } from '../screens/ChartScreen';
import { ScreenerScreen } from '../screens/ScreenerScreen';
import { WatchlistScreen } from '../screens/WatchlistScreen';

const Tab = createBottomTabNavigator();

export const RootNavigator: React.FC = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: VN_COLORS.bgCard,
          borderTopColor: VN_COLORS.border,
          height: 60,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: VN_COLORS.up,
        tabBarInactiveTintColor: VN_COLORS.textSecondary,
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'pulse';
          if (route.name === 'Market') iconName = 'stats-chart';
          else if (route.name === 'Chart') iconName = 'analytics';
          else if (route.name === 'Screener') iconName = 'funnel';
          else if (route.name === 'Watchlist') iconName = 'notifications';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Market" component={MarketScreen} options={{ title: 'Thị trường' }} />
      <Tab.Screen name="Chart" component={ChartScreen} options={{ title: 'Biểu đồ VSA' }} />
      <Tab.Screen name="Screener" component={ScreenerScreen} options={{ title: 'Bộ lọc VSA' }} />
      <Tab.Screen name="Watchlist" component={WatchlistScreen} options={{ title: 'Theo dõi' }} />
    </Tab.Navigator>
  );
};
