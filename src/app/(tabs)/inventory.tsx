import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, FileDown, ClipboardList, Edit3, Check, X } from 'lucide-react-native';
import { getInventoryList, deleteInventory, updateInventoryStatus } from '@/db/api';
import type { InventoryRecord } from '@/types/types';

export default function InventoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [records, setRecords] = useState<InventoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useFocusEffect(useCallback(() => {
    loadRecords();
  }, []));

  // ===== 从后端 API 加载盘点记录 =====
  const loadRecords = async () => {
    setLoading(true);
    try {
      const data = await getInventoryList();
      setRecords(data);
    } catch (error) {
      console.error('加载盘点记录失败:', error);
      Alert.alert('提示', '加载盘点记录失败，请检查网络连接');
    } finally {
      setLoading(false);
    }
  };

  // ===== 编辑盘点数量 =====
  const startEdit = (record: InventoryRecord) => {
    setEditingId(record.id);
    setEditQty(String(record.actual_stock || 0));
    setDeleteConfirmId(null);
  };

  const confirmEdit = async (record: InventoryRecord) => {
    const qty = parseInt(editQty, 10);
    if (isNaN(qty) || qty < 0) {
      Alert.alert('提示', '请输入有效的数量');
      setEditingId(null);
      return;
    }
    try {
      // 调用后端更新盘点单状态
      await updateInventoryStatus(record.id, qty > 0 ? 1 : 0);
      Alert.alert('成功', '盘点单状态已更新');
    } catch (error) {
      Alert.alert('错误', '更新失败，请重试');
    } finally {
      setEditingId(null);
      await loadRecords();
    }
  };

  // ===== 删除盘点单 =====
  const handleDelete = async (id: string) => {
    try {
      await deleteInventory(id);
      Alert.alert('成功', '盘点单已删除');
    } catch (error) {
      Alert.alert('错误', '删除失败，请重试');
    } finally {
      setDeleteConfirmId(null);
      await loadRecords();
    }
  };

  // ===== 导出 CSV =====
  const handleExport = () => {
    if (records.length === 0) return;
    
    const header = '盘点单号,名称,状态,创建人,创建时间\n';
    const rows = records.map(r => {
      const statusMap: Record<number, string> = { 0: '草稿', 1: '已审核', 2: '已完成' };
      const statusText = statusMap[r.status] || '未知';
      return `"${r.id}","${r.name || '盘点单'}","${statusText}","${r.CreatedBy || ''}","${r.CreatedAt || ''}"`;
    }).join('\n');
    
    if (process.env.EXPO_OS === 'web') {
      const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `盘点记录_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  // ===== 清空所有记录（仅本地确认） =====
  const handleClearAll = () => {
    Alert.alert(
      '确认清空',
      '确定要清空所有盘点记录吗？此操作不可撤销！',
      [
        { text: '取消', style: 'cancel' },
        { 
          text: '确认清空', 
          style: 'destructive',
          onPress: async () => {
            // 逐个删除
            for (const record of records) {
              try {
                await deleteInventory(record.id);
              } catch (e) {
                console.error('删除失败:', e);
              }
            }
            setShowClearConfirm(false);
            await loadRecords();
            Alert.alert('成功', '已清空所有盘点记录');
          }
        }
      ]
    );
  };

  // ===== 渲染单个盘点单 =====
  const renderItem = ({ item }: { item: InventoryRecord }) => {
    const isDeleteConfirm = deleteConfirmId === item.id;
    const statusMap: Record<number, { text: string; color: string }> = {
      0: { text: '草稿', color: '#FF6B00' },
      1: { text: '已审核', color: '#2E7D32' },
      2: { text: '已完成', color: '#1565C0' },
    };
    const statusInfo = statusMap[item.status] || { text: '未知', color: '#90A4AE' };

    return (
      <View className="bg-card border border-border rounded-xl overflow-hidden" style={{ borderCurve: 'continuous' }}>
        <View className="px-4 py-3 border-b border-border flex-row justify-between items-start">
          <View className="flex-1 mr-2">
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
              {item.name || '盘点单'}
            </Text>
            <Text className="text-xs text-muted-foreground mt-0.5">{item.id}</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Text style={{ color: statusInfo.color }} className="text-xs font-semibold">
              {statusInfo.text}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {item.CreatedAt ? new Date(item.CreatedAt).toLocaleDateString('zh-CN') : ''}
            </Text>
          </View>
        </View>
        
        <View className="px-4 py-3 flex-row gap-2">
          <StatBox label="创建人" value={item.CreatedBy || '未知'} />
          <StatBox label="状态" value={statusInfo.text} color={statusInfo.color} />
        </View>

        {/* 操作按钮 */}
        <View className="flex-row border-t border-border">
          {isDeleteConfirm ? (
            <>
              <Pressable 
                onPress={() => handleDelete(item.id)} 
                className="flex-1 py-2.5 items-center bg-destructive/10 active:opacity-70 flex-row justify-center gap-1"
              >
                <Trash2 size={15} color="#C62828" />
                <Text className="text-destructive text-xs font-semibold">确认删除</Text>
              </Pressable>
              <View className="w-px bg-border" />
              <Pressable 
                onPress={() => setDeleteConfirmId(null)} 
                className="flex-1 py-2.5 items-center active:opacity-70 flex-row justify-center gap-1"
              >
                <X size={15} color="#546E7A" />
                <Text className="text-muted-foreground text-xs">取消</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable 
                onPress={() => setDeleteConfirmId(item.id)} 
                className="flex-1 py-2.5 items-center active:opacity-70 flex-row justify-center gap-1"
              >
                <Trash2 size={15} color="#C62828" />
                <Text className="text-destructive text-xs">删除</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    );
  };

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="light" backgroundColor="#1565C0" />
      
      <View style={{ paddingTop: insets.top + 12, paddingBottom: 16 }} className="bg-primary px-5">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-primary-foreground text-xl font-bold">盘点记录</Text>
            <Text className="text-primary-foreground/70 text-sm mt-0.5">共 {records.length} 条记录</Text>
          </View>
          <Pressable
            onPress={handleExport}
            disabled={records.length === 0}
            className={`flex-row items-center gap-1.5 px-3 py-2 rounded-lg ${
              records.length === 0 ? 'bg-white/20' : 'bg-white/30 active:opacity-80'
            }`}
          >
            <FileDown size={16} color="#FFFFFF" />
            <Text className="text-white text-sm font-semibold">导出CSV</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1565C0" />
        </View>
      ) : records.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8 gap-3">
          <ClipboardList size={56} color="#90A4AE" />
          <Text className="text-lg font-semibold text-muted-foreground">暂无盘点记录</Text>
          <Text className="text-sm text-muted-foreground text-center">
            扫码盘点后，盘点单将显示在这里
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/scan' as never)}
            className="mt-2 bg-primary px-6 py-3 rounded-xl active:opacity-80"
          >
            <Text className="text-primary-foreground font-semibold">去扫码</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={records}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={
            records.length > 0 ? (
              <View className="mt-4 items-center">
                {showClearConfirm ? (
                  <View className="flex-row gap-3">
                    <Pressable 
                      onPress={handleClearAll}
                      className="bg-destructive px-5 py-2.5 rounded-xl active:opacity-80"
                    >
                      <Text className="text-white text-sm font-semibold">确认清空</Text>
                    </Pressable>
                    <Pressable 
                      onPress={() => setShowClearConfirm(false)}
                      className="bg-secondary px-5 py-2.5 rounded-xl active:opacity-80"
                    >
                      <Text className="text-foreground text-sm">取消</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable onPress={() => setShowClearConfirm(true)} className="py-2">
                    <Text className="text-destructive/70 text-sm">清空所有盘点记录</Text>
                  </Pressable>
                )}
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

// ===== 统计信息组件 =====
function StatBox({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View className="flex-1 bg-secondary rounded-lg p-2 items-center" style={{ borderCurve: 'continuous' }}>
      <Text className="text-xs text-muted-foreground mb-1">{label}</Text>
      <Text style={{ color: color ?? '#1A1D20' }} className="text-sm font-bold">{value}</Text>
    </View>
  );
}