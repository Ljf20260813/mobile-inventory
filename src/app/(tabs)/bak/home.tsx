import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ScanLine,
  ClipboardList,
  History,
  Wifi,
  WifiOff,
  ChevronRight,
  Search,
} from 'lucide-react-native';
import { getAccountSets, getActiveAccountId, getInventoryRecords, getQueryHistory } from '@/lib/store';
import { testAccountConnectivity } from '@/db/api';
import type { AccountSet } from '@/types/types';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [activeAccount, setActiveAccount] = useState<AccountSet | null>(null);
  const [connectivity, setConnectivity] = useState<'connected' | 'disconnected' | 'testing' | 'unknown'>('unknown');
  const [inventoryCount, setInventoryCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);
  const [manualBarcode, setManualBarcode] = useState('');
  const [loadingConn, setLoadingConn] = useState(false);

  const loadData = useCallback(async () => {
    const [sets, activeId, records, history] = await Promise.all([
      getAccountSets(),
      getActiveAccountId(),
      getInventoryRecords(),
      getQueryHistory(),
    ]);
    const active = sets.find(s => s.id === activeId) ?? sets[0] ?? null;
    setActiveAccount(active);
    setInventoryCount(records.length);
    setHistoryCount(history.length);
  }, []);

  useFocusEffect(useCallback(() => {
    loadData();
  }, [loadData]));

  const checkConnectivity = async () => {
    if (!activeAccount || loadingConn) return;
    setLoadingConn(true);
    setConnectivity('testing');
    try {
      const result = await testAccountConnectivity(activeAccount);
      setConnectivity(result.success ? 'connected' : 'disconnected');
    } catch {
      setConnectivity('disconnected');
    } finally {
      setLoadingConn(false);
    }
  };

  const handleManualSearch = () => {
    const code = manualBarcode.trim();
    if (!code) return;
    router.push({ pathname: '/(tabs)/scan', params: { barcode: code } } as never);
    setManualBarcode('');
  };

  const connColor = connectivity === 'connected' ? '#2E7D32' : connectivity === 'disconnected' ? '#C62828' : '#546E7A';
  const ConnIcon = connectivity === 'connected' ? Wifi : WifiOff;

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="light" backgroundColor="#1565C0" />
      {/* 顶部蓝色 Header */}
      <View
        style={{ paddingTop: insets.top + 12, paddingBottom: 20 }}
        className="bg-primary px-5"
      >
        <Text className="text-primary-foreground text-2xl font-bold tracking-wide">盘点扫码</Text>
        <Text className="text-primary-foreground/70 text-sm mt-1">仓库盘点管理工具</Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 16 }}
        contentInsetAdjustmentBehavior="automatic"
      >
        {/* 帐套状态卡片 */}
        <Pressable
          className="bg-card rounded-xl p-4 border border-border"
          style={{ borderCurve: 'continuous' }}
          onPress={() => router.push('/(tabs)/settings' as never)}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="text-xs text-muted-foreground mb-1">当前帐套</Text>
              <Text className="text-base font-semibold text-foreground">
                {activeAccount?.name ?? '未配置帐套'}
              </Text>
              {activeAccount && (
                <Text className="text-xs text-muted-foreground mt-0.5">
                  {activeAccount.host}:{activeAccount.port} / {activeAccount.database}
                </Text>
              )}
            </View>
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={checkConnectivity}
                className="flex-row items-center gap-1 px-3 py-1.5 rounded-lg bg-secondary"
              >
                {loadingConn
                  ? <ActivityIndicator size="small" color={connColor} />
                  : <ConnIcon size={14} color={connColor} />
                }
                <Text style={{ color: connColor }} className="text-xs font-medium">
                  {connectivity === 'connected' ? '已连接'
                    : connectivity === 'disconnected' ? '断开'
                    : connectivity === 'testing' ? '测试中'
                    : '测试连接'}
                </Text>
              </Pressable>
              <ChevronRight size={18} color="#90A4AE" />
            </View>
          </View>
        </Pressable>

        {/* 手动输入条码 */}
        <View className="bg-card rounded-xl p-4 border border-border" style={{ borderCurve: 'continuous' }}>
          <Text className="text-sm font-semibold text-foreground mb-3">手动查询</Text>
          <View className="flex-row gap-2">
            <TextInput
              className="flex-1 bg-secondary rounded-lg px-3 py-2.5 text-foreground text-sm"
              placeholder="输入商品条码..."
              placeholderTextColor="#90A4AE"
              value={manualBarcode}
              onChangeText={setManualBarcode}
              onSubmitEditing={handleManualSearch}
              returnKeyType="search"
            />
            <Pressable
              onPress={handleManualSearch}
              className="bg-primary rounded-lg px-4 items-center justify-center active:opacity-70"
            >
              <Search size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {/* 功能入口 */}
        <Text className="text-sm font-semibold text-muted-foreground px-1">功能入口</Text>
        <View className="flex-row gap-3">
          <Pressable
            className="flex-1 bg-primary rounded-xl p-4 items-center active:opacity-80"
            style={{ borderCurve: 'continuous' }}
            onPress={() => router.push('/(tabs)/scan' as never)}
          >
            <ScanLine size={32} color="#FFFFFF" />
            <Text className="text-primary-foreground font-semibold mt-2 text-sm">扫码查询</Text>
            <Text className="text-primary-foreground/60 text-xs mt-0.5">扫描商品条码</Text>
          </Pressable>
          <Pressable
            className="flex-1 bg-card border border-border rounded-xl p-4 items-center active:opacity-80"
            style={{ borderCurve: 'continuous' }}
            onPress={() => router.push('/(tabs)/inventory' as never)}
          >
            <ClipboardList size={32} color="#1565C0" />
            <Text className="text-foreground font-semibold mt-2 text-sm">盘点记录</Text>
            <Text className="text-muted-foreground text-xs mt-0.5">{inventoryCount} 条记录</Text>
          </Pressable>
        </View>

        {/* 查询历史快捷入口 */}
        <Pressable
          className="bg-card rounded-xl p-4 border border-border flex-row items-center justify-between active:opacity-80"
          style={{ borderCurve: 'continuous' }}
          onPress={() => router.push('/(tabs)/scan' as never)}
        >
          <View className="flex-row items-center gap-3">
            <View className="w-10 h-10 rounded-full bg-secondary items-center justify-center">
              <History size={20} color="#1565C0" />
            </View>
            <View>
              <Text className="text-sm font-semibold text-foreground">查询历史</Text>
              <Text className="text-xs text-muted-foreground">最近 {historyCount} 条查询记录</Text>
            </View>
          </View>
          <ChevronRight size={18} color="#90A4AE" />
        </Pressable>
      </ScrollView>
    </View>
  );
}
