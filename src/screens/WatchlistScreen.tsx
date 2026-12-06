import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { VN_COLORS } from '../constants/theme';

interface WatchItem {
  symbol: string;
  alertEnabled: boolean;
  lastSignal: string;
}

export const WatchlistScreen: React.FC<{
  navigation?: { navigate: (screen: string, params?: Record<string, unknown>) => void };
}> = ({ navigation }) => {
  const [input, setInput] = useState('');
  const [list, setList] = useState<WatchItem[]>([
    { symbol: 'HPG', alertEnabled: true, lastSignal: 'DT (SOS) - Vol 2.1x' },
    { symbol: 'SSI', alertEnabled: true, lastSignal: 'TS (SOS) - Vol 0.58x' },
    { symbol: 'FPT', alertEnabled: false, lastSignal: 'Chưa có tín hiệu mới' },
    { symbol: 'MWG', alertEnabled: true, lastSignal: 'UT (SOW) - Vol 1.95x' },
  ]);

  const addSymbol = () => {
    const clean = input.trim().toUpperCase();
    if (!clean || list.some((i) => i.symbol === clean)) return;
    setList((prev) => [{ symbol: clean, alertEnabled: true, lastSignal: 'Đang theo dõi VSA...' }, ...prev]);
    setInput('');
  };

  const toggleAlert = (symbol: string) => {
    setList((prev) =>
      prev.map((item) =>
        item.symbol === symbol ? { ...item, alertEnabled: !item.alertEnabled } : item
      )
    );
  };

  const testPushNotification = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Quyền thông báo', 'Vui lòng cấp quyền thông báo để nhận cảnh báo nến VSA.');
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'VN-VSA Pulse • Tín hiệu SOS [DT]',
        body: 'HPG vừa xuất hiện mẫu hình Down Thrust / Spring với Volume 2.1x MA20.',
      },
      trigger: null,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Danh mục & Cảnh báo VSA</Text>
        <TouchableOpacity style={styles.testBtn} onPress={testPushNotification}>
          <Text style={styles.testBtnText}>Thử thông báo</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Nhập mã CK (VD: VCB, TCB)..."
          placeholderTextColor={VN_COLORS.textSecondary}
          style={styles.input}
          autoCapitalize="characters"
        />
        <TouchableOpacity style={styles.addBtn} onPress={addSymbol}>
          <Text style={styles.addBtnText}>Thêm</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={list}
        keyExtractor={(item) => item.symbol}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation?.navigate('Chart', { symbol: item.symbol })}
          >
            <View>
              <Text style={styles.symbol}>{item.symbol}</Text>
              <Text style={styles.signal}>{item.lastSignal}</Text>
            </View>
            <View style={styles.switchWrap}>
              <Text style={styles.switchLabel}>Cảnh báo</Text>
              <Switch
                value={item.alertEnabled}
                onValueChange={() => toggleAlert(item.symbol)}
                trackColor={{ false: VN_COLORS.border, true: VN_COLORS.up }}
              />
            </View>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: VN_COLORS.bgPrimary },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: VN_COLORS.border,
  },
  title: { color: VN_COLORS.textPrimary, fontSize: 19, fontWeight: '800' },
  testBtn: {
    backgroundColor: VN_COLORS.bgElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: VN_COLORS.up,
  },
  testBtnText: { color: VN_COLORS.up, fontSize: 12, fontWeight: '700' },
  inputRow: { flexDirection: 'row', padding: 14, gap: 8 },
  input: {
    flex: 1,
    backgroundColor: VN_COLORS.bgCard,
    color: VN_COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: VN_COLORS.border,
  },
  addBtn: {
    backgroundColor: VN_COLORS.up,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
  },
  addBtnText: { color: '#0B0E14', fontWeight: '800' },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: VN_COLORS.bgCard,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: VN_COLORS.border,
  },
  symbol: { color: VN_COLORS.textPrimary, fontSize: 16, fontWeight: '800' },
  signal: { color: VN_COLORS.textSecondary, fontSize: 12, marginTop: 4 },
  switchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchLabel: { color: VN_COLORS.textSecondary, fontSize: 12 },
});
