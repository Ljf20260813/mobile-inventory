import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, FileDown, ClipboardList, Edit3, Check, X } from 'lucide-react-native';
import {
  getInventoryRecords,
  saveInventoryRecord,
  deleteInventoryRecord,
  clearInventoryRecords,
} from '@/lib/store';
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

  const loadRecords = async () => {
    setLoading(true);
    const data = await getInventoryRecords();
    setRecords(data);
    setLoading(false);
  };

  const startEdit = (record: InventoryRecord) => {
    setEditingId(record.id);
    setEditQty(String(record.actual_stock));
    setDeleteConfirmId(null);
  };

  const confirmEdit = async (record: InventoryRecord) => {
    const qty = parseInt(editQty, 10);
    if (isNaN(qty) || qty < 0) {
      setEditingId(null);
      return;
    }
    const updated: InventoryRecord = {
      ...record,
      actual_stock: qty,
      difference: qty - record.book_stock,
    };
    await saveInventoryRecord(updated);
    setEditingId(null);
    await loadRecords();
  };

  const handleDelete = async (id: string) => {
    await deleteInventoryRecord(id);
    setDeleteConfirmId(null);
    await loadRecords();
  };

  const handleExport = () => {
    if (records.length === 0) return;
    // 生成CSV格式导出文本
    const header = '条码,商品名称,规格,单位,账面库存,实盘数量,差异,备注,时间\n';
    const rows = records.map(r =>
      `"${r.barcode}","${r.product_name}","${r.spec ?? ''}","${r.unit ?? ''}",${r.book_stock},${r.actual_stock},${r.difference},"${r.note ?? ''}","${new Date(r.created_at).toLocaleString('zh-CN')}"`
    ).join('\n');
    // Web端下载
    if (process.env.EXPO_OS === 'web') {
      const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `盘点记录_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
    // APP端暂时只提示（实际可通过 expo-sharing 分享）
  };

  // 统计信息
  const totalDiff = records.reduce((s, r) => s + Math.abs(r.difference), 0);
  const overCount = records.filter(r => r.difference > 0).length;
  const shortCount = records.filter(r => r.difference < 0).length;

  const renderItem = ({ item }: { item: InventoryRecord }) => {
    const isEditing = editingId === item.id;
    const isDeleteConfirm = deleteConfirmId === item.id;
    const diffColor = item.difference > 0 ? '#2E7D32' : item.difference < 0 ? '#C62828' : '#546E7A';
    const diffPrefix = item.difference > 0 ? '+' : '';

    return (
      <View className="bg-card border border-border rounded-xl overflow-hidden" style={{ borderCurve: 'continuous' }}>
        <View className="px-4 py-3 border-b border-border flex-row justify-between items-start">
          <View className="flex-1 mr-2">
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>{item.product_name}</Text>
            <Text className="text-xs text-muted-foreground mt-0.5">{item.barcode}</Text>
          </View>
          <Text className="text-xs text-muted-foreground">
            {new Date(item.created_at).toLocaleDateString('zh-CN')}
          </Text>
        </View>
        <View className="px-4 py-3 flex-row gap-2">
          <StatBox label="账面" value={String(item.book_stock)} />
          <StatBox label="实盘" value={isEditing ? editQty : String(item.actual_stock)} isEditing={isEditing}
            onEdit={() => startEdit(item)} editQty={editQty} setEditQty={setEditQty} />
          <StatBox label="差异" value={`${diffPrefix}${item.difference}`} color={diffColor} />
        </View>
        {item.spec && (
          <View className="px-4 pb-2">
            <Text className="text-xs text-muted-foreground">规格：{item.spec}{item.unit ? ` / 单位：${item.unit}` : ''}</Text>
          </View>
        )}
        {item.note && (
          <View className="px-4 pb-2">
            <Text className="text-xs text-muted-foreground">备注：{item.note}</Text>
          </View>
        )}
        {/* 操作按钮 */}
        <View className="flex-row border-t border-border">
          {isEditing ? (
            <>
              <Pressable onPress={() => confirmEdit(item)} className="flex-1 py-2.5 items-center bg-primary/10 active:opacity-70 flex-row justify-center gap-1">
                <Check size={15} color="#1565C0" />
                <Text className="text-primary text-xs font-semibold">确认</Text>
              </Pressable>
              <View className="w-px bg-border" />
              <Pressable onPress={() => setEditingId(null)} className="flex-1 py-2.5 items-center active:opacity-70 flex-row justify-center gap-1">
                <X size={15} color="#546E7A" />
                <Text className="text-muted-foreground text-xs">取消</Text>
              </Pressable>
            </>
          ) : isDeleteConfirm ? (
            <>
              <Pressable onPress={() => handleDelete(item.id)} className="flex-1 py-2.5 items-center bg-destructive/10 active:opacity-70 flex-row justify-center gap-1">
                <Trash2 size={15} color="#C62828" />
                <Text className="text-destructive text-xs font-semibold">确认删除</Text>
              </Pressable>
              <View className="w-px bg-border" />
              <Pressable onPress={() => setDeleteConfirmId(null)} className="flex-1 py-2.5 items-center active:opacity-70 flex-row justify-center gap-1">
                <X size={15} color="#546E7A" />
                <Text className="text-muted-foreground text-xs">取消</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable onPress={() => startEdit(item)} className="flex-1 py-2.5 items-center active:opacity-70 flex-row justify-center gap-1">
                <Edit3 size={15} color="#1565C0" />
                <Text className="text-primary text-xs">修改数量</Text>
              </Pressable>
              <View className="w-px bg-border" />
              <Pressable onPress={() => setDeleteConfirmId(item.id)} className="flex-1 py-2.5 items-center active:opacity-70 flex-row justify-center gap-1">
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
            className={`flex-row items-center gap-1.5 px-3 py-2 rounded-lg ${records.length === 0 ? 'bg-white/20' : 'bg-white/30 active:opacity-80'}`}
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
            前往扫码页扫描商品条码，添加盘点数量后记录将显示在这里
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/scan' as never)}
            className="mt-2 bg-primary px-6 py-3 rounded-xl active:opacity-80"
          >
            <Text className="text-primary-foreground font-semibold">去扫码</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* 统计摘要 */}
          <View className="flex-row px-4 py-3 gap-3 border-b border-border bg-card">
            <SummaryItem label="盘盈" value={overCount} color="#2E7D32" />
            <SummaryItem label="盘亏" value={shortCount} color="#C62828" />
            <SummaryItem label="差异合计" value={totalDiff} color="#1565C0" />
          </View>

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
                      <Pressable onPress={() => { clearInventoryRecords(); setShowClearConfirm(false); loadRecords(); }}
                        className="bg-destructive px-5 py-2.5 rounded-xl active:opacity-80">
                        <Text className="text-white text-sm font-semibold">确认清空</Text>
                      </Pressable>
                      <Pressable onPress={() => setShowClearConfirm(false)}
                        className="bg-secondary px-5 py-2.5 rounded-xl active:opacity-80">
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
        </>
      )}
    </View>
  );
}

function StatBox({ label, value, color, isEditing, onEdit, editQty, setEditQty }: {
  label: string; value: string; color?: string;
  isEditing?: boolean; onEdit?: () => void;
  editQty?: string; setEditQty?: (v: string) => void;
}) {
  return (
    <View className="flex-1 bg-secondary rounded-lg p-2 items-center" style={{ borderCurve: 'continuous' }}>
      <Text className="text-xs text-muted-foreground mb-1">{label}</Text>
      {isEditing && setEditQty ? (
        <TextInput
          className="text-sm font-bold text-center w-full text-foreground"
          value={editQty}
          onChangeText={t => setEditQty(t.replace(/[^0-9]/g, ''))}
          keyboardType="numeric"
          autoFocus
          selectTextOnFocus
        />
      ) : (
        <Pressable onPress={onEdit}>
          <Text style={{ color: color ?? '#1A1D20' }} className="text-sm font-bold">{value}</Text>
        </Pressable>
      )}
    </View>
  );
}

function SummaryItem({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View className="flex-1 items-center">
      <Text style={{ color }} className="text-lg font-bold">{value}</Text>
      <Text className="text-xs text-muted-foreground">{label}</Text>
    </View>
  );
}
