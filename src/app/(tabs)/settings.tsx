import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, Trash2, Check, X, Edit3, Wifi, WifiOff, Settings } from 'lucide-react-native';
import {
  getAccountSets,
  saveAccountSet,
  deleteAccountSet,
  getActiveAccountId,
  setActiveAccountId,
} from '@/lib/store';
import { testAccountConnectivity } from '@/db/api';
import type { AccountSet, ConnectivityResult } from '@/types/types';

type FormData = Omit<AccountSet, 'id' | 'status'>;

const defaultForm: FormData = {
  name: '',
  host: '',
  port: 1433,
  database: '',
  username: '',
  password: '',
  is_default: false,
};

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [sets, setSets] = useState<AccountSet[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [testResults, setTestResults] = useState<Record<string, ConnectivityResult & { testing?: boolean }>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState<FormData>(defaultForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    loadData();
  }, []));

  const loadData = async () => {
    const [data, id] = await Promise.all([getAccountSets(), getActiveAccountId()]);
    setSets(data);
    setActiveId(id);
    setLoading(false);
  };

  const handleTestConnectivity = async (set: AccountSet) => {
    setTestResults(prev => ({ ...prev, [set.id]: { success: false, message: '', testing: true } }));
    const result = await testAccountConnectivity(set);
    setTestResults(prev => ({ ...prev, [set.id]: { ...result, testing: false } }));
  };

  const handleSetActive = async (id: string) => {
    await setActiveAccountId(id);
    setActiveId(id);
  };

  const validateForm = (): boolean => {
    if (!form.name.trim()) { setFormError('帐套名称不能为空'); return false; }
    if (!form.host.trim()) { setFormError('数据库地址不能为空'); return false; }
    if (!form.database.trim()) { setFormError('数据库名称不能为空'); return false; }
    if (!form.username.trim()) { setFormError('用户名不能为空'); return false; }
    if (form.port < 1 || form.port > 65535) { setFormError('端口号无效（1-65535）'); return false; }
    setFormError(null);
    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    setSaving(true);
    try {
      const set: AccountSet = {
        ...form,
        id: editingId ?? `set_${Date.now()}`,
        status: 'unknown',
      };
      await saveAccountSet(set);
      setShowAddForm(false);
      setEditingId(null);
      setForm(defaultForm);
      await loadData();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (set: AccountSet) => {
    setEditingId(set.id);
    setForm({
      name: set.name,
      host: set.host,
      port: set.port,
      database: set.database,
      username: set.username,
      password: set.password ?? '',
      is_default: set.is_default,
    });
    setShowAddForm(true);
    setFormError(null);
    setDeleteConfirmId(null);
  };

  const handleDelete = async (id: string) => {
    await deleteAccountSet(id);
    if (activeId === id) {
      const remaining = sets.filter(s => s.id !== id);
      if (remaining.length > 0) await setActiveAccountId(remaining[0].id);
    }
    setDeleteConfirmId(null);
    await loadData();
  };

  const cancelForm = () => {
    setShowAddForm(false);
    setEditingId(null);
    setForm(defaultForm);
    setFormError(null);
  };

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="light" backgroundColor="#1565C0" />
      <View style={{ paddingTop: insets.top + 12, paddingBottom: 16 }} className="bg-primary px-5">
        <View className="flex-row items-center gap-2">
          <Settings size={20} color="#FFFFFF" />
          <Text className="text-primary-foreground text-xl font-bold">帐套配置</Text>
        </View>
        <Text className="text-primary-foreground/70 text-sm mt-0.5">管理 SQL Server 数据库连接</Text>
      </View>

      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 16 }}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
        >
          {loading ? (
            <View className="py-12 items-center">
              <ActivityIndicator size="large" color="#1565C0" />
            </View>
          ) : (
            <>
              {/* 帐套列表 */}
              {sets.map(set => {
                const testResult = testResults[set.id];
                const isActive = set.id === activeId;
                return (
                  <View
                    key={set.id}
                    className={`bg-card rounded-xl border overflow-hidden ${isActive ? 'border-primary' : 'border-border'}`}
                    style={{ borderCurve: 'continuous' }}
                  >
                    {/* 帐套标题 */}
                    <View className={`px-4 py-3 flex-row items-center justify-between ${isActive ? 'bg-primary/10' : 'bg-secondary'} border-b border-border`}>
                      <View className="flex-row items-center gap-2 flex-1">
                        {isActive && <View className="w-2 h-2 rounded-full bg-primary" />}
                        <Text className={`text-sm font-bold ${isActive ? 'text-primary' : 'text-foreground'}`} numberOfLines={1}>{set.name}</Text>
                        {isActive && <Text className="text-xs bg-primary/20 text-primary px-1.5 py-0.5 rounded">使用中</Text>}
                      </View>
                      <View className="flex-row gap-2">
                        <Pressable onPress={() => handleEdit(set)} className="p-1.5 active:opacity-70">
                          <Edit3 size={16} color="#546E7A" />
                        </Pressable>
                        {!isActive && sets.length > 1 && (
                          <Pressable onPress={() => setDeleteConfirmId(set.id)} className="p-1.5 active:opacity-70">
                            <Trash2 size={16} color="#C62828" />
                          </Pressable>
                        )}
                      </View>
                    </View>

                    {/* 帐套详情 */}
                    <View className="px-4 py-3 gap-1.5">
                      <InfoRow label="服务器" value={`${set.host}:${set.port}`} />
                      <InfoRow label="数据库" value={set.database} />
                      <InfoRow label="用户名" value={set.username} />
                    </View>

                    {/* 删除确认 */}
                    {deleteConfirmId === set.id && (
                      <View className="px-4 py-3 bg-destructive/10 border-t border-border flex-row items-center justify-between">
                        <Text className="text-destructive text-sm font-medium">确认删除此帐套？</Text>
                        <View className="flex-row gap-2">
                          <Pressable onPress={() => handleDelete(set.id)} className="bg-destructive px-3 py-1.5 rounded-lg active:opacity-80">
                            <Text className="text-white text-xs font-semibold">删除</Text>
                          </Pressable>
                          <Pressable onPress={() => setDeleteConfirmId(null)} className="bg-secondary px-3 py-1.5 rounded-lg active:opacity-80">
                            <Text className="text-foreground text-xs">取消</Text>
                          </Pressable>
                        </View>
                      </View>
                    )}

                    {/* 连通性测试结果 */}
                    {testResult && !testResult.testing && (
                      <View className={`px-4 py-2.5 border-t border-border flex-row items-center gap-2 ${testResult.success ? 'bg-green-50' : 'bg-red-50'}`}>
                        {testResult.success
                          ? <Wifi size={14} color="#2E7D32" />
                          : <WifiOff size={14} color="#C62828" />
                        }
                        <Text className={`text-xs font-medium ${testResult.success ? 'text-green-700' : 'text-red-700'}`}>
                          {testResult.message}
                          {testResult.latency_ms && ` (${testResult.latency_ms}ms)`}
                        </Text>
                      </View>
                    )}

                    {/* 操作栏 */}
                    <View className="flex-row border-t border-border">
                      {!isActive && (
                        <>
                          <Pressable
                            onPress={() => handleSetActive(set.id)}
                            className="flex-1 py-2.5 items-center flex-row justify-center gap-1.5 active:opacity-70"
                          >
                            <Check size={14} color="#1565C0" />
                            <Text className="text-primary text-xs font-semibold">切换为当前</Text>
                          </Pressable>
                          <View className="w-px bg-border" />
                        </>
                      )}
                      <Pressable
                        onPress={() => handleTestConnectivity(set)}
                        disabled={testResult?.testing}
                        className="flex-1 py-2.5 items-center flex-row justify-center gap-1.5 active:opacity-70"
                      >
                        {testResult?.testing
                          ? <ActivityIndicator size="small" color="#546E7A" />
                          : <Wifi size={14} color="#546E7A" />
                        }
                        <Text className="text-muted-foreground text-xs">
                          {testResult?.testing ? '测试中...' : '测试连通'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}

              {/* 添加帐套按钮 */}
              {!showAddForm && (
                <Pressable
                  onPress={() => { setShowAddForm(true); setEditingId(null); setForm(defaultForm); setFormError(null); }}
                  className="border-2 border-dashed border-primary/40 rounded-xl p-4 items-center flex-row justify-center gap-2 active:opacity-70"
                  style={{ borderCurve: 'continuous' }}
                >
                  <Plus size={18} color="#1565C0" />
                  <Text className="text-primary font-semibold text-sm">添加新帐套</Text>
                </Pressable>
              )}

              {/* 添加/编辑表单 */}
              {showAddForm && (
                <View className="bg-card rounded-xl border border-border overflow-hidden" style={{ borderCurve: 'continuous' }}>
                  <View className="px-4 py-3 bg-secondary border-b border-border flex-row justify-between items-center">
                    <Text className="text-sm font-bold text-foreground">
                      {editingId ? '编辑帐套' : '添加新帐套'}
                    </Text>
                    <Pressable onPress={cancelForm} className="p-1 active:opacity-70">
                      <X size={18} color="#546E7A" />
                    </Pressable>
                  </View>
                  <View className="p-4 gap-3">
                    <FormField label="帐套名称*" value={form.name} onChangeText={v => setForm(f => ({ ...f, name: v }))} placeholder="如：北京仓库" />
                    <FormField label="服务器地址*" value={form.host} onChangeText={v => setForm(f => ({ ...f, host: v }))} placeholder="如：192.168.1.100" />
                    <FormField label="端口*" value={String(form.port)} onChangeText={v => setForm(f => ({ ...f, port: parseInt(v) || 1433 }))} placeholder="1433" keyboardType="numeric" />
                    <FormField label="数据库名*" value={form.database} onChangeText={v => setForm(f => ({ ...f, database: v }))} placeholder="如：inventory" />
                    <FormField label="用户名*" value={form.username} onChangeText={v => setForm(f => ({ ...f, username: v }))} placeholder="如：sa" />
                    <FormField label="密码" value={form.password ?? ''} onChangeText={v => setForm(f => ({ ...f, password: v }))} placeholder="数据库密码" secureTextEntry />

                    {formError && (
                      <Text className="text-destructive text-sm">{formError}</Text>
                    )}

                    <View className="flex-row gap-3 mt-1">
                      <Pressable
                        onPress={cancelForm}
                        className="flex-1 py-3 items-center bg-secondary rounded-lg active:opacity-70"
                      >
                        <Text className="text-foreground font-semibold text-sm">取消</Text>
                      </Pressable>
                      <Pressable
                        onPress={handleSave}
                        disabled={saving}
                        className="flex-1 py-3 items-center bg-primary rounded-lg active:opacity-80 flex-row justify-center gap-2"
                      >
                        {saving && <ActivityIndicator size="small" color="#FFFFFF" />}
                        <Text className="text-primary-foreground font-semibold text-sm">
                          {saving ? '保存中...' : '保存配置'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              )}

              {/* 说明 */}
              <View className="bg-secondary rounded-xl p-4" style={{ borderCurve: 'continuous' }}>
                <Text className="text-xs font-semibold text-muted-foreground mb-2">📌 配置说明</Text>
                <Text className="text-xs text-muted-foreground leading-5">
                  • 后端通过 Supabase Edge Function 代理连接 SQL Server{'\n'}
                  • 确保手机与服务器在同一局域网或服务器有公网访问{'\n'}
                  • 默认端口 1433 为 SQL Server 标准端口{'\n'}
                  • 配置保存在本地，密码经加密存储
                </Text>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between items-center">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-xs font-medium text-foreground">{value}</Text>
    </View>
  );
}

function FormField({ label, value, onChangeText, placeholder, keyboardType, secureTextEntry }: {
  label: string; value: string; onChangeText: (v: string) => void;
  placeholder?: string; keyboardType?: 'default' | 'numeric'; secureTextEntry?: boolean;
}) {
  return (
    <View>
      <Text className="text-xs text-muted-foreground mb-1">{label}</Text>
      <TextInput
        className="bg-secondary rounded-lg px-3 py-2.5 text-foreground text-sm"
        placeholder={placeholder}
        placeholderTextColor="#90A4AE"
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType ?? 'default'}
        secureTextEntry={secureTextEntry}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
}
