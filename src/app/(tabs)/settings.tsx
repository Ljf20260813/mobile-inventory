import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Settings, Wifi, WifiOff, Save, Server } from 'lucide-react-native';
import { getApiConfig, saveApiConfig, testApiConnection } from '@/lib/store';
import type { ApiConfig } from '@/types/types';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  
  const [host, setHost] = useState('');
  const [port, setPort] = useState('5000');
  const [timeout, setTimeout] = useState('30000');

  useFocusEffect(useCallback(() => {
    loadConfig();
  }, []));

  const loadConfig = async () => {
    setLoading(true);
    const saved = await getApiConfig();
    if (saved) {
      const url = saved.baseUrl;
      const match = url.match(/^https?:\/\/([\w.-]+)(?::(\d+))?/);
      if (match) {
        setHost(match[1] || '');
        setPort(match[2] || '5000');
      } else {
        setHost('192.168.1.100');
        setPort('5000');
      }
      setTimeout(String(saved.timeout || 30000));
    } else {
      setHost('');
      setPort('5000');
      setTimeout('30000');
    }
    setLoading(false);
  };

  const buildBaseUrl = (): string => {
    const trimmedHost = host.trim();
    const trimmedPort = port.trim();
    if (!trimmedHost) return '';
    if (trimmedPort) {
      return `http://${trimmedHost}:${trimmedPort}`;
    }
    return `http://${trimmedHost}`;
  };

  const handleSave = async () => {
    const trimmedHost = host.trim();
    const trimmedPort = port.trim();

    if (!trimmedHost) {
      Alert.alert('提示', '请输入服务器 IP 地址');
      return;
    }

    const ipPattern = /^(\d{1,3}\.){3}\d{1,3}$/;
    const domainPattern = /^[a-zA-Z0-9.-]+$/;
    if (!ipPattern.test(trimmedHost) && !domainPattern.test(trimmedHost)) {
      Alert.alert('提示', '请输入有效的 IP 地址或域名');
      return;
    }

    if (trimmedPort) {
      const portNum = parseInt(trimmedPort);
      if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
        Alert.alert('提示', '端口号无效（1-65535）');
        return;
      }
    }

    const baseUrl = buildBaseUrl();
    const timeoutNum = parseInt(timeout) || 30000;

    setSaving(true);
    try {
      await saveApiConfig({ baseUrl, timeout: timeoutNum });
      Alert.alert('✅ 成功', '配置已保存');
    } catch (error) {
      Alert.alert('❌ 错误', error instanceof Error ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    const trimmedHost = host.trim();
    if (!trimmedHost) {
      Alert.alert('提示', '请先输入服务器 IP 地址');
      return;
    }

    const baseUrl = buildBaseUrl();
    if (!baseUrl) {
      Alert.alert('提示', '请先输入有效的地址');
      return;
    }

    setTesting(true);
    setTestResult(null);
    
    try {
      const result = await testApiConnection(baseUrl);
      setTestResult({
        success: result.success,
        message: result.message,
      });
      if (result.success) {
        Alert.alert('✅ 连接成功', `API 服务正常\n${result.message}`);
      } else {
        Alert.alert('❌ 连接失败', result.message);
      }
    } catch (error) {
      setTestResult({
        success: false,
        message: error instanceof Error ? error.message : '连接异常',
      });
      Alert.alert('❌ 连接失败', error instanceof Error ? error.message : '请检查网络和地址');
    } finally {
      setTesting(false);
    }
  };

  const displayUrl = buildBaseUrl() || '未配置';

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="light" backgroundColor="#1565C0" />
      <View style={{ paddingTop: insets.top + 12, paddingBottom: 16 }} className="bg-primary px-5">
        <View className="flex-row items-center gap-2">
          <Settings size={20} color="#FFFFFF" />
          <Text className="text-primary-foreground text-xl font-bold">服务配置</Text>
        </View>
        <Text className="text-primary-foreground/70 text-sm mt-0.5">配置后端 API 服务地址</Text>
      </View>

      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {loading ? (
            <View className="py-12 items-center">
              <ActivityIndicator size="large" color="#1565C0" />
              <Text className="text-muted-foreground mt-2">加载配置...</Text>
            </View>
          ) : (
            <>
              <View className="bg-card rounded-xl border border-border overflow-hidden" style={{ borderCurve: 'continuous' }}>
                <View className="px-4 py-3 bg-secondary border-b border-border flex-row items-center gap-2">
                  <Server size={16} color="#1565C0" />
                  <Text className="text-sm font-bold text-foreground">API 服务</Text>
                </View>
                <View className="p-4 gap-4">
                  <View>
                    <Text className="text-xs text-muted-foreground mb-1">服务器 IP 地址 *</Text>
                    <TextInput
                      className="bg-secondary rounded-lg px-3 py-2.5 text-foreground text-sm"
                      placeholder="192.168.1.100"
                      placeholderTextColor="#90A4AE"
                      value={host}
                      onChangeText={setHost}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <Text className="text-xs text-muted-foreground mt-1">
                      ⚡ 确保手机与服务器在同一 WiFi 网络
                    </Text>
                  </View>

                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Text className="text-xs text-muted-foreground mb-1">端口号</Text>
                      <TextInput
                        className="bg-secondary rounded-lg px-3 py-2.5 text-foreground text-sm"
                        placeholder="5000"
                        placeholderTextColor="#90A4AE"
                        value={port}
                        onChangeText={setPort}
                        keyboardType="numeric"
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="text-xs text-muted-foreground mb-1">超时 (ms)</Text>
                      <TextInput
                        className="bg-secondary rounded-lg px-3 py-2.5 text-foreground text-sm"
                        placeholder="30000"
                        placeholderTextColor="#90A4AE"
                        value={timeout}
                        onChangeText={setTimeout}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View className="bg-primary/5 rounded-lg p-2.5 border border-primary/20">
                    <Text className="text-xs text-muted-foreground">当前地址</Text>
                    <Text className="text-sm font-medium text-primary mt-0.5">
                      {displayUrl}
                    </Text>
                  </View>

                  {testResult && (
                    <View className={`p-3 rounded-lg flex-row items-center gap-2 ${testResult.success ? 'bg-green-50' : 'bg-red-50'}`}>
                      {testResult.success
                        ? <Wifi size={16} color="#2E7D32" />
                        : <WifiOff size={16} color="#C62828" />
                      }
                      <Text className={`text-sm font-medium ${testResult.success ? 'text-green-700' : 'text-red-700'}`}>
                        {testResult.message}
                      </Text>
                    </View>
                  )}

                  <View className="flex-row gap-3">
                    <Pressable
                      onPress={handleTestConnection}
                      disabled={testing}
                      className="flex-1 py-3 items-center bg-secondary rounded-lg active:opacity-70 flex-row justify-center gap-2"
                    >
                      {testing
                        ? <ActivityIndicator size="small" color="#1565C0" />
                        : <Wifi size={16} color="#1565C0" />
                      }
                      <Text className="text-primary font-semibold text-sm">
                        {testing ? '测试中...' : '测试连接'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={handleSave}
                      disabled={saving}
                      className="flex-1 py-3 items-center bg-primary rounded-lg active:opacity-80 flex-row justify-center gap-2"
                    >
                      {saving
                        ? <ActivityIndicator size="small" color="#FFFFFF" />
                        : <Save size={16} color="#FFFFFF" />
                      }
                      <Text className="text-primary-foreground font-semibold text-sm">
                        {saving ? '保存中...' : '保存配置'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              <View className="bg-secondary rounded-xl p-4" style={{ borderCurve: 'continuous' }}>
                <Text className="text-xs font-semibold text-muted-foreground mb-2">📡 使用说明</Text>
                <Text className="text-xs text-muted-foreground leading-5">
                  1. 启动 C# 后端服务，查看监听的 IP 和端口{'\n'}
                  2. 确保手机与服务器在同一 WiFi 网络{'\n'}
                  3. 输入服务器 IP 地址和端口号{'\n'}
                  4. 点击「测试连接」验证是否连通{'\n'}
                  5. 测试成功后点击「保存配置」即可使用
                </Text>
              </View>

              <View className="bg-card rounded-xl border border-border p-4" style={{ borderCurve: 'continuous' }}>
                <Text className="text-xs font-semibold text-muted-foreground mb-2">📋 当前配置</Text>
                <View className="flex-row justify-between items-center py-1">
                  <Text className="text-xs text-muted-foreground">服务器</Text>
                  <Text className="text-xs font-medium text-foreground">{host || '未配置'}</Text>
                </View>
                <View className="flex-row justify-between items-center py-1">
                  <Text className="text-xs text-muted-foreground">端口</Text>
                  <Text className="text-xs font-medium text-foreground">{port || '未配置'}</Text>
                </View>
                <View className="flex-row justify-between items-center py-1">
                  <Text className="text-xs text-muted-foreground">完整地址</Text>
                  <Text className="text-xs font-medium text-foreground">{displayUrl}</Text>
                </View>
                <View className="flex-row justify-between items-center py-1">
                  <Text className="text-xs text-muted-foreground">超时时间</Text>
                  <Text className="text-xs font-medium text-foreground">{timeout || 30000}ms</Text>
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}