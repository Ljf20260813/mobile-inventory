import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Alert,
  Platform,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { 
  ArrowLeft, 
  Plus, 
  ClipboardCheck, 
  Package, 
  CheckCircle2,
  Search,
  Filter,
  X,
  Layers,
  Minus,
  RefreshCw
} from 'lucide-react-native';
import { queryProductByBarcode, submitBatchScan } from '@/db/api';
import { getCurrentSheetId } from '@/lib/store';
import type { Product, StockInfo } from '@/types/types';

export default function ProductDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { barcode: paramBarcode } = useLocalSearchParams<{ barcode?: string }>();

  const [barcode, setBarcode] = useState(paramBarcode ?? '');
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [batchInputs, setBatchInputs] = useState<Map<string, string>>(new Map());
  const [selectedBatches, setSelectedBatches] = useState<Set<string>>(new Set());
  const [searchKeyword, setSearchKeyword] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'inStock'>('inStock');
  const [sortMode, setSortMode] = useState<'batchNo' | 'stock'>('batchNo');

  useFocusEffect(useCallback(() => {
    if (paramBarcode) {
      fetchProduct(paramBarcode);
    }
  }, [paramBarcode]));

  const fetchProduct = async (code: string) => {
    setLoading(true);
    setError(null);
    setProduct(null);
    try {
      const result = await queryProductByBarcode(code);
      if (result) {
        setProduct(result);
        setBarcode(code);
        if (result.batchList && result.batchList.length > 0) {
          const inStockBatches = new Set(
            result.batchList.filter(b => b.currentQty > 0).map(b => b.batchNo)
          );
          setSelectedBatches(inStockBatches);
          const defaultInputs = new Map<string, string>();
          result.batchList.forEach(b => {
            defaultInputs.set(b.batchNo, b.currentQty > 0 ? String(b.currentQty) : '0');
          });
          setBatchInputs(defaultInputs);
        }
      } else {
        setError('未找到该商品信息');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '查询失败');
    } finally {
      setLoading(false);
    }
  };

  const filteredBatchList = useMemo(() => {
    if (!product?.batchList) return [];
    
    let list = [...product.batchList];

    if (searchKeyword.trim()) {
      const keyword = searchKeyword.trim().toLowerCase();
      list = list.filter(b => b.batchNo.toLowerCase().includes(keyword));
    }

    if (filterMode === 'inStock') {
      list = list.filter(b => b.currentQty > 0);
    }

    if (sortMode === 'batchNo') {
      list.sort((a, b) => a.batchNo.localeCompare(b.batchNo));
    } else if (sortMode === 'stock') {
      list.sort((a, b) => b.currentQty - a.currentQty);
    }

    return list;
  }, [product?.batchList, searchKeyword, filterMode, sortMode]);

  const toggleBatchSelection = (batchNo: string) => {
    const newSet = new Set(selectedBatches);
    if (newSet.has(batchNo)) {
      newSet.delete(batchNo);
    } else {
      newSet.add(batchNo);
    }
    setSelectedBatches(newSet);
  };

  const toggleAllBatches = () => {
    const filtered = filteredBatchList;
    const allSelected = filtered.every(b => selectedBatches.has(b.batchNo));
    
    if (allSelected) {
      const newSet = new Set(selectedBatches);
      filtered.forEach(b => newSet.delete(b.batchNo));
      setSelectedBatches(newSet);
    } else {
      const newSet = new Set(selectedBatches);
      filtered.forEach(b => newSet.add(b.batchNo));
      setSelectedBatches(newSet);
    }
  };

  const setAllToStock = () => {
    const newMap = new Map(batchInputs);
    selectedBatches.forEach(batchNo => {
      const stock = getBatchStock(batchNo);
      newMap.set(batchNo, String(stock));
    });
    setBatchInputs(newMap);
  };

  const quickAdjustQty = (batchNo: string, delta: number) => {
    const current = parseInt(batchInputs.get(batchNo) || '0', 10);
    const newVal = Math.max(0, current + delta);
    const newMap = new Map(batchInputs);
    newMap.set(batchNo, String(newVal));
    setBatchInputs(newMap);
  };

  const getBatchStock = (batchNo: string): number => {
    if (!product?.batchList) return 0;
    const found = product.batchList.find(b => b.batchNo === batchNo);
    return found?.currentQty || 0;
  };

  const getTotalSelectedQty = (): number => {
    let total = 0;
    selectedBatches.forEach(batchNo => {
      const qty = parseInt(batchInputs.get(batchNo) || '0', 10);
      total += isNaN(qty) ? 0 : qty;
    });
    return total;
  };

  const getTotalStock = (): number => {
    if (!product?.batchList) return 0;
    return product.batchList.reduce((sum, b) => sum + b.currentQty, 0);
  };

  // ============================================================
  // ⭐ 通用提示函数（兼容 Web 和手机端）
  // ============================================================

  const showAlert = (title: string, message: string, buttons?: any[]) => {
    if (Platform.OS === 'web') {
      // Web 端使用浏览器原生 alert/confirm
      if (buttons && buttons.length > 0) {
        // 如果有按钮，使用 confirm
        const confirmBtn = buttons.find(b => b.text !== '取消');
        if (confirmBtn) {
          const result = window.confirm(`${title}\n\n${message}`);
          if (result) {
            confirmBtn.onPress?.();
          }
        } else {
          alert(`${title}\n\n${message}`);
        }
      } else {
        alert(`${title}\n\n${message}`);
      }
    } else {
      // 手机端使用 React Native Alert
      Alert.alert(title, message, buttons);
    }
  };

  const handleSubmit = async () => {
    console.log('🔵 提交盘点开始');
    console.log('商品:', product?.name);
    console.log('商品编码:', product?.goodsCode);
    console.log('选中批号:', Array.from(selectedBatches));
    console.log('批号数量:', Object.fromEntries(batchInputs));

    if (!product) {
      console.log('❌ product 为空');
      showAlert('错误', '商品信息丢失，请重新查询');
      return;
    }

    if (selectedBatches.size === 0) {
      console.log('❌ 未选中任何批号');
      showAlert('提示', '请至少选择一个批号');
      return;
    }

    const totalQty = getTotalSelectedQty();
    console.log('📊 盘点总数:', totalQty);

    if (totalQty <= 0) {
      console.log('❌ 盘点总数为 0');
      showAlert('提示', '盘点总数必须大于 0');
      return;
    }

    const sheetId = await getCurrentSheetId();

    if (!sheetId) {
      console.log('❌ 未找到当前盘点单号');
      showAlert('提示', '请先在扫码页面创建或选择盘点单');
      return;
    }

    console.log('📋 使用盘点单号:', sheetId);

    // ⭐ 提交逻辑
    const doSubmit = async () => {
      console.log('🟢 用户确认提交');
      setSaving(true);
      try {
        const results = [];
        for (const batchNo of selectedBatches) {
          const qty = parseInt(batchInputs.get(batchNo) || '0', 10);
          console.log(`📦 提交批号: ${batchNo}，数量: ${qty}`);
          if (qty > 0) {
            const batchInfo = product.batchList?.find(b => b.batchNo === batchNo);
            const result = await submitBatchScan({
              sheetId: sheetId,
              goodsCode: product.goodsCode,
              batchNo: batchNo,
              stockId: batchInfo?.shelf || '',
              quantity: qty,
            });
            console.log(`✅ 提交成功:`, result);
            results.push(result);
          }
        }

        // ⭐ 提交成功提示（兼容 Web 和手机端）
        const successMsg = `已盘点 ${product.name}\n盘点单号: ${sheetId}\n批号数: ${results.length}\n总数量: ${totalQty}`;
        showAlert('✅ 提交成功', successMsg, [
          { text: '继续扫码', onPress: () => router.push('/(tabs)/scan') }
        ]);
      } catch (e: unknown) {
        console.log('❌ 提交失败:', e);
        let errorMsg = '请重试';
        if (e instanceof Error) {
          errorMsg = e.message;
          // 将 \n 替换为实际换行符
          errorMsg = errorMsg.replace(/\\n/g, '\n');
        }
        // ⭐ 提交失败提示（兼容 Web 和手机端）
        showAlert('⚠️ 提交失败', errorMsg);
      } finally {
        setSaving(false);
        console.log('🔵 提交流程结束');
      }
    };

    // ⭐ 确认弹窗（兼容 Web 和手机端）
    const confirmMsg = `商品: ${product.name}\n盘点单号: ${sheetId}\n批号: ${selectedBatches.size} 个\n盘点总数: ${totalQty}`;
    if (Platform.OS === 'web') {
      const confirmed = window.confirm(`确认提交？\n\n${confirmMsg}`);
      if (confirmed) {
        await doSubmit();
      } else {
        console.log('🔴 用户取消提交');
      }
    } else {
      Alert.alert(
        '确认提交',
        confirmMsg,
        [
          { text: '取消', style: 'cancel' },
          { text: '确认提交', onPress: doSubmit }
        ]
      );
    }
  };

  const renderBatchItem = ({ item, index }: { item: StockInfo; index: number }) => {
    const isSelected = selectedBatches.has(item.batchNo);
    const qty = batchInputs.get(item.batchNo) || '0';
    const stock = item.currentQty;
    const isInStock = stock > 0;

    return (
      <Pressable
        key={index}
        onPress={() => toggleBatchSelection(item.batchNo)}
        className={`flex-row items-center p-3 rounded-lg mb-1.5 border ${
          isSelected 
            ? 'bg-primary/5 border-primary' 
            : isInStock 
              ? 'bg-secondary border-transparent' 
              : 'bg-muted/30 border-transparent opacity-50'
        }`}
      >
        <Pressable
          onPress={() => toggleBatchSelection(item.batchNo)}
          className={`w-5 h-5 rounded-full border-2 mr-3 items-center justify-center flex-shrink-0 ${
            isSelected ? 'border-primary bg-primary' : 'border-muted-foreground'
          }`}
        >
          {isSelected && <CheckCircle2 size={12} color="#FFFFFF" />}
        </Pressable>

        <View className="flex-1">
          <Text className="text-sm font-medium text-foreground">
            批号：{item.batchNo || '无批号'}
          </Text>
          <Text className="text-xs text-muted-foreground">
            库存：{stock} {product?.unit || ''}
          </Text>
          {item.shelf && (
            <Text className="text-xs text-muted-foreground">
              仓号：{item.shelf}
            </Text>
          )}
          {item.mfgDate && (
            <Text className="text-xs text-muted-foreground">
              生产日期：{new Date(item.mfgDate).toLocaleDateString('zh-CN')}
            </Text>
          )}
          {item.uDate && (
            <Text className="text-xs text-muted-foreground">
              有效期至：{new Date(item.uDate).toLocaleDateString('zh-CN')}
            </Text>
          )}
          {item.tempQty !== undefined && item.tempQty > 0 && (
            <Text className="text-xs text-orange-500">
              临时库存：{item.tempQty}
            </Text>
          )}
        </View>

        {isSelected && isInStock && (
          <View className="flex-row items-center gap-1 ml-2 bg-white rounded-lg border border-border px-1 py-0.5">
            <Pressable
              onPress={() => quickAdjustQty(item.batchNo, -1)}
              className="w-7 h-7 items-center justify-center"
            >
              <Minus size={14} color="#1A1A2E" />
            </Pressable>
            <TextInput
              className="w-10 bg-transparent px-0 py-0.5 text-center text-sm font-bold text-foreground"
              value={qty}
              onChangeText={(v) => {
                const newMap = new Map(batchInputs);
                newMap.set(item.batchNo, v.replace(/[^0-9]/g, ''));
                setBatchInputs(newMap);
              }}
              keyboardType="numeric"
            />
            <Pressable
              onPress={() => quickAdjustQty(item.batchNo, 1)}
              className="w-7 h-7 items-center justify-center"
            >
              <Plus size={14} color="#1A1A2E" />
            </Pressable>
          </View>
        )}

        {isSelected && !isInStock && (
          <Text className="text-xs text-muted-foreground ml-2">无库存</Text>
        )}
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="light" backgroundColor="#1565C0" />
      
      <View style={{ paddingTop: insets.top + 12, paddingBottom: 16 }} className="bg-primary px-5 flex-row items-center gap-3">
        <Pressable onPress={() => router.back()} className="w-8 h-8 items-center justify-center">
          <ArrowLeft size={22} color="#FFFFFF" />
        </Pressable>
        <Text className="text-primary-foreground text-xl font-bold flex-1">商品详情</Text>
        <View className="bg-primary-foreground/20 px-3 py-1 rounded-full flex-row items-center gap-1">
          <Package size={12} color="#FFFFFF" />
          <Text className="text-white text-xs font-medium">
            {selectedBatches.size}/{filteredBatchList.length}
          </Text>
        </View>
      </View>

      <FlatList
        data={filteredBatchList}
        keyExtractor={(item, index) => `${item.batchNo}_${index}`}
        renderItem={renderBatchItem}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListHeaderComponent={
          <>
            {loading ? (
              <View className="py-12 items-center">
                <ActivityIndicator size="large" color="#1565C0" />
                <Text className="text-muted-foreground mt-2">查询中...</Text>
              </View>
            ) : error ? (
              <View className="bg-destructive/10 rounded-xl p-4 border border-destructive/30">
                <Text className="text-destructive text-sm">{error}</Text>
              </View>
            ) : product && (
              <>
                <View className="bg-card rounded-xl border border-border p-4 mb-4">
                  <Text className="text-lg font-bold text-foreground">{product.name}</Text>
                  <View className="mt-2 gap-1">
                    <InfoRow label="商品编码" value={product.goodsCode} />
                    <InfoRow label="条码" value={product.barcode} />
                    <InfoRow label="规格" value={product.spec || '-'} />
                    <InfoRow label="单位" value={product.unit || '-'} />
                    <InfoRow label="国药准字" value={product.warrant || '-'} />
                    <InfoRow label="厂家" value={product.origin || '-'} />
                    <InfoRow label="售价" value={product.price ? `¥${product.price.toFixed(2)}` : '-'} />
                    <InfoRow label="总库存" value={`${product.stock ?? 0}`} highlight />
                  </View>
                </View>

                <View className="mb-3 gap-2">
                  <View className="flex-row items-center bg-secondary rounded-lg px-3 py-1 border border-border">
                    <Search size={16} color="#78909C" />
                    <TextInput
                      className="flex-1 px-2 py-2 text-sm text-foreground"
                      placeholder="搜索批号..."
                      placeholderTextColor="#90A4AE"
                      value={searchKeyword}
                      onChangeText={setSearchKeyword}
                    />
                    {searchKeyword ? (
                      <Pressable onPress={() => setSearchKeyword('')}>
                        <X size={16} color="#78909C" />
                      </Pressable>
                    ) : null}
                  </View>

                  <View className="flex-row gap-2 flex-wrap">
                    <Pressable
                      onPress={toggleAllBatches}
                      className="flex-1 py-2 bg-secondary rounded-lg border border-border flex-row items-center justify-center gap-1"
                    >
                      <Layers size={14} color="#1565C0" />
                      <Text className="text-xs text-primary font-medium">
                        {filteredBatchList.every(b => selectedBatches.has(b.batchNo)) 
                          ? '取消全选' 
                          : `全选 (${filteredBatchList.length})`}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={setAllToStock}
                      className="flex-1 py-2 bg-primary/10 rounded-lg border border-primary/20 flex-row items-center justify-center gap-1"
                    >
                      <RefreshCw size={14} color="#1565C0" />
                      <Text className="text-xs text-primary font-medium">设为库存</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setFilterMode(f => f === 'inStock' ? 'all' : 'inStock')}
                      className="py-2 px-3 bg-secondary rounded-lg border border-border flex-row items-center gap-1"
                    >
                      <Filter size={14} color="#78909C" />
                      <Text className="text-xs text-muted-foreground">
                        {filterMode === 'inStock' ? '有库存' : '全部'}
                      </Text>
                    </Pressable>
                  </View>

                  <View className="flex-row justify-between items-center bg-secondary/50 px-3 py-2 rounded-lg">
                    <Text className="text-xs text-muted-foreground">
                      共 {filteredBatchList.length} 个批号
                      {searchKeyword ? ` (筛选)` : ''}
                    </Text>
                    <View className="flex-row items-center gap-3">
                      <Text className="text-xs text-muted-foreground">
                        已选 <Text className="text-primary font-bold">{selectedBatches.size}</Text>
                      </Text>
                      <Text className="text-xs text-muted-foreground">
                        总数 <Text className="text-primary font-bold">{getTotalSelectedQty()}</Text>
                      </Text>
                    </View>
                  </View>
                </View>
              </>
            )}
          </>
        }
        ListFooterComponent={
          product && !loading && (
            <Pressable
              onPress={handleSubmit}
              disabled={saving || selectedBatches.size === 0}
              className={`mt-4 p-4 rounded-xl items-center flex-row justify-center gap-2 ${
                saving || selectedBatches.size === 0 ? 'bg-muted' : 'bg-accent'
              }`}
            >
              {saving
                ? <ActivityIndicator size="small" color="#FFFFFF" />
                : <ClipboardCheck size={20} color="#FFFFFF" />
              }
              <Text className="text-white font-bold text-base">
                {saving ? '提交中...' : `提交盘点 (${getTotalSelectedQty()})`}
              </Text>
            </Pressable>
          )
        }
      />
    </View>
  );
}

function InfoRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View className="flex-row justify-between items-center py-1 border-b border-border last:border-0">
      <Text className="text-sm text-muted-foreground">{label}</Text>
      <Text className={`text-sm font-semibold ${highlight ? 'text-primary' : 'text-foreground'}`}>{value}</Text>
    </View>
  );
}