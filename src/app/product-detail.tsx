import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Plus, ClipboardCheck, Package } from 'lucide-react-native';
import { queryProductByBarcode } from '@/db/api';
import {
  saveInventoryRecord,
  getActiveAccountId,
} from '@/lib/store';
import type { Product, InventoryRecord } from '@/types/types';

export default function ProductDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { barcode: paramBarcode } = useLocalSearchParams<{ barcode?: string }>();

  const [barcode, setBarcode] = useState(paramBarcode ?? '');
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actualQty, setActualQty] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useFocusEffect(useCallback(() => {
    if (paramBarcode) {
      fetchProduct(paramBarcode);
    }
  }, [paramBarcode]));

  const fetchProduct = async (code: string) => {
    setLoading(true);
    setError(null);
    setProduct(null);
    setSaveSuccess(false);
    try {
      const activeId = await getActiveAccountId();
      const result = await queryProductByBarcode(code, activeId);
      if (result) {
        setProduct(result);
        setBarcode(code);
        setActualQty(result.stock !== undefined ? String(result.stock) : '');
      } else {
        setError('未找到该商品信息');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '查询失败，请检查网络和帐套配置');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToInventory = async () => {
    if (!product) return;
    const qty = parseInt(actualQty, 10);
    if (isNaN(qty) || qty < 0) {
      setError('请输入有效的盘点数量（非负整数）');
      return;
    }
    setSaving(true);
    try {
      const bookStock = product.stock ?? 0;
      const record: InventoryRecord = {
        id: `${barcode}_${Date.now()}`,
        barcode,
        product_name: product.name,
        spec: product.spec,
        unit: product.unit,
        book_stock: bookStock,
        actual_stock: qty,
        difference: qty - bookStock,
        created_at: new Date().toISOString(),
        note: note.trim() || undefined,
      };
      await saveInventoryRecord(record);
      setSaveSuccess(true);
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="light" backgroundColor="#1565C0" />
      {/* Header */}
      <View style={{ paddingTop: insets.top + 12, paddingBottom: 16 }} className="bg-primary px-5 flex-row items-center gap-3">
        <Pressable onPress={() => router.back()} className="w-8 h-8 items-center justify-center">
          <ArrowLeft size={22} color="#FFFFFF" />
        </Pressable>
        <Text className="text-primary-foreground text-xl font-bold flex-1">商品详情</Text>
      </View>

      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <FlatList
          data={[]}
          renderItem={null}
          contentContainerStyle={{ padding: 16, gap: 16 }}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <>
              {/* 条码信息 */}
              <View className="bg-card rounded-xl p-4 border border-border" style={{ borderCurve: 'continuous' }}>
                <Text className="text-xs text-muted-foreground mb-1">商品条码</Text>
                <Text className="text-base font-bold text-foreground tracking-wider">{barcode || '—'}</Text>
              </View>

              {/* Loading */}
              {loading && (
                <View className="bg-card rounded-xl p-8 border border-border items-center gap-3" style={{ borderCurve: 'continuous' }}>
                  <ActivityIndicator size="large" color="#1565C0" />
                  <Text className="text-muted-foreground text-sm">正在查询商品信息...</Text>
                </View>
              )}

              {/* Error */}
              {error && (
                <View className="bg-destructive/10 rounded-xl p-4 border border-destructive/30" style={{ borderCurve: 'continuous' }}>
                  <Text className="text-destructive text-sm">{error}</Text>
                </View>
              )}

              {/* 成功提示 */}
              {saveSuccess && (
                <View className="bg-green-50 rounded-xl p-4 border border-green-200" style={{ borderCurve: 'continuous' }}>
                  <Text className="text-green-700 text-sm font-medium">✓ 已添加到盘点记录</Text>
                </View>
              )}

              {/* 商品信息 */}
              {product && !loading && (
                <>
                  <View className="bg-card rounded-xl border border-border overflow-hidden" style={{ borderCurve: 'continuous' }}>
                    <View className="flex-row items-center gap-2 px-4 py-3 bg-primary/10 border-b border-border">
                      <Package size={16} color="#1565C0" />
                      <Text className="text-primary text-sm font-semibold">商品信息</Text>
                    </View>
                    <View className="p-4 gap-3">
                      <Text className="text-xl font-bold text-foreground">{product.name}</Text>
                      {[
                        { label: '规格', value: product.spec },
                        { label: '单位', value: product.unit },
                        { label: '分类', value: product.category },
                        { label: '账面库存', value: product.stock !== undefined ? `${product.stock}` : undefined },
                        { label: '售价', value: product.price !== undefined ? `¥${product.price.toFixed(2)}` : undefined },
                      ].filter(r => r.value !== undefined).map(({ label, value }) => (
                        <View key={label} className="flex-row justify-between items-center py-1 border-b border-border last:border-0">
                          <Text className="text-sm text-muted-foreground">{label}</Text>
                          <Text className="text-sm font-semibold text-foreground">{value}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* 录入盘点数量 */}
                  <View className="bg-card rounded-xl border border-border overflow-hidden" style={{ borderCurve: 'continuous' }}>
                    <View className="flex-row items-center gap-2 px-4 py-3 bg-accent/10 border-b border-border">
                      <ClipboardCheck size={16} color="#FF6B00" />
                      <Text className="text-accent text-sm font-semibold">录入盘点</Text>
                    </View>
                    <View className="p-4 gap-3">
                      <View>
                        <Text className="text-sm text-muted-foreground mb-1.5">实盘数量</Text>
                        <TextInput
                          className="bg-secondary rounded-lg px-3 py-3 text-foreground text-base font-semibold"
                          placeholder="输入实盘数量"
                          placeholderTextColor="#90A4AE"
                          value={actualQty}
                          onChangeText={text => {
                            setActualQty(text.replace(/[^0-9]/g, ''));
                            setSaveSuccess(false);
                            setError(null);
                          }}
                          keyboardType="numeric"
                          returnKeyType="done"
                        />
                      </View>
                      {actualQty !== '' && !isNaN(parseInt(actualQty)) && (
                        <View className="flex-row justify-between items-center bg-secondary rounded-lg px-3 py-2.5">
                          <Text className="text-sm text-muted-foreground">差异数量</Text>
                          <Text className={`text-sm font-bold ${parseInt(actualQty) - (product.stock ?? 0) > 0 ? 'text-green-600' : parseInt(actualQty) - (product.stock ?? 0) < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                            {parseInt(actualQty) - (product.stock ?? 0) > 0 ? '+' : ''}{parseInt(actualQty) - (product.stock ?? 0)}
                          </Text>
                        </View>
                      )}
                      <View>
                        <Text className="text-sm text-muted-foreground mb-1.5">备注（可选）</Text>
                        <TextInput
                          className="bg-secondary rounded-lg px-3 py-2.5 text-foreground text-sm"
                          placeholder="添加备注..."
                          placeholderTextColor="#90A4AE"
                          value={note}
                          onChangeText={setNote}
                          multiline
                          numberOfLines={2}
                        />
                      </View>
                    </View>
                  </View>

                  {/* 添加按钮 */}
                  <Pressable
                    onPress={handleAddToInventory}
                    disabled={saving || !actualQty}
                    className={`rounded-xl p-4 items-center flex-row justify-center gap-2 ${saving || !actualQty ? 'bg-muted' : 'bg-accent active:opacity-80'}`}
                    style={{ borderCurve: 'continuous' }}
                  >
                    {saving
                      ? <ActivityIndicator size="small" color="#FFFFFF" />
                      : <Plus size={20} color="#FFFFFF" />
                    }
                    <Text className="text-white font-bold text-base">
                      {saving ? '保存中...' : '添加到盘点记录'}
                    </Text>
                  </Pressable>
                </>
              )}
            </>
          }
        />
      </KeyboardAvoidingView>
    </View>
  );
}
