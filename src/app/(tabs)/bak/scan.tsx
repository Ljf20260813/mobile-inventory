import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  ScrollView,
  Alert,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import {
  ScanLine,
  Flashlight,
  FlashlightOff,
  Image as ImageIcon,
  X,
  Search,
  Clock,
  Trash2,
  RefreshCw,
} from 'lucide-react-native';
import { queryProductByBarcode } from '@/db/api';
import {
  addQueryHistory,
  getQueryHistory,
  clearQueryHistory,
  getCurrentSheetId,
  setCurrentSheetId,
} from '@/lib/store';
import { getUnfinishedInventoryList, createNewSheet } from '@/db/api';
import SheetSelectionModal from '@/components/SheetSelectionModal';
import type { Product, QueryHistory, InventoryRecord } from '@/types/types';

function ScannerOverlay() {
  return (
    <View className="absolute inset-0 items-center justify-center">
      <View
        className="absolute top-0 left-0 right-0"
        style={{ height: '30%', backgroundColor: 'rgba(0,0,0,0.55)' }}
      />
      <View
        className="absolute bottom-0 left-0 right-0"
        style={{ height: '30%', backgroundColor: 'rgba(0,0,0,0.55)' }}
      />
      <View
        className="absolute left-0 top-[30%] bottom-[30%]"
        style={{ width: '10%', backgroundColor: 'rgba(0,0,0,0.55)' }}
      />
      <View
        className="absolute right-0 top-[30%] bottom-[30%]"
        style={{ width: '10%', backgroundColor: 'rgba(0,0,0,0.55)' }}
      />
      <View style={{ width: 240, height: 160, position: 'relative' }}>
        {[
          { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
          { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
          { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
          { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
        ].map((style, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              width: 28,
              height: 28,
              borderColor: '#FF6B00',
              ...style,
            }}
          />
        ))}
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '50%',
            height: 2,
            backgroundColor: 'rgba(255,107,0,0.7)',
          }}
        />
      </View>
      <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 12 }}>
        将条码对准取景框
      </Text>
    </View>
  );
}

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ barcode?: string }>();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isQuerying, setIsQuerying] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [lastBarcode, setLastBarcode] = useState<string>('');
  const [manualInput, setManualInput] = useState('');
  const [history, setHistory] = useState<QueryHistory[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const isScanning = useRef(false);

  // ===== 盘点单相关状态 =====
  const [currentSheetId, setCurrentSheetIdState] = useState<string | null>(null);
  const [currentSheetItems, setCurrentSheetItems] = useState<number>(0);
  const [showSheetModal, setShowSheetModal] = useState(false);
  const [unfinishedSheets, setUnfinishedSheets] = useState<InventoryRecord[]>([]);
  const [loadingSheets, setLoadingSheets] = useState(false);

  // ===== 获取或创建盘点单号 =====
  const getOrCreateSheetId = async (): Promise<string> => {
    // 1. 从本地读取
    let sheetId = await getCurrentSheetId();
    if (sheetId) {
      setCurrentSheetIdState(sheetId);
      // 获取已录商品数
      try {
        const sheets = await getUnfinishedInventoryList();
        const found = sheets.find((s) => s.id === sheetId);
        if (found) {
          setCurrentSheetItems(found.totalItems || 0);
        }
      } catch (e) {
        console.log('获取盘点单详情失败');
      }
      return sheetId;
    }

    // 2. 获取未完成的盘点单
    setLoadingSheets(true);
    try {
      const sheets = await getUnfinishedInventoryList();
      setUnfinishedSheets(sheets);

      if (sheets.length === 0) {
        const newSheet = await createNewSheet('手机盘点');
        await setCurrentSheetId(newSheet.sheetId);
        setCurrentSheetIdState(newSheet.sheetId);
        setCurrentSheetItems(0);
        return newSheet.sheetId;
      }

      if (sheets.length === 1) {
        await setCurrentSheetId(sheets[0].id);
        setCurrentSheetIdState(sheets[0].id);
        setCurrentSheetItems(sheets[0].totalItems || 0);
        return sheets[0].id;
      }

      // 多张未完成单 → 弹窗选择
      setShowSheetModal(true);
      return new Promise((resolve) => {
        (window as any).__resolveSheet = resolve;
      });
    } finally {
      setLoadingSheets(false);
    }
  };

  // ===== 弹窗选择回调 =====
  const handleSheetSelect = async (selectedId: string | 'new' | 'clear') => {
    setShowSheetModal(false);

    if (selectedId === 'clear') {
      await setCurrentSheetId('');
      setCurrentSheetIdState(null);
      setCurrentSheetItems(0);
      // 重新创建
      await getOrCreateSheetId();
      return;
    }

    let sheetId: string;
    if (selectedId === 'new') {
      const newSheet = await createNewSheet('手机盘点');
      sheetId = newSheet.sheetId;
      setCurrentSheetItems(0);
    } else {
      sheetId = selectedId;
      const sheets = await getUnfinishedInventoryList();
      const found = sheets.find((s) => s.id === sheetId);
      setCurrentSheetItems(found?.totalItems || 0);
    }

    await setCurrentSheetId(sheetId);
    setCurrentSheetIdState(sheetId);

    if ((window as any).__resolveSheet) {
      (window as any).__resolveSheet(sheetId);
      (window as any).__resolveSheet = null;
    }
  };

  // ===== 关闭弹窗 =====
  const handleSheetModalClose = () => {
    setShowSheetModal(false);
    if (unfinishedSheets.length > 0) {
      handleSheetSelect(unfinishedSheets[0].id);
    } else {
      handleSheetSelect('new');
    }
  };

  // ===== 切换盘点单 =====
  const handleSwitchSheet = async () => {
    setLoadingSheets(true);
    try {
      const sheets = await getUnfinishedInventoryList();
      setUnfinishedSheets(sheets);
      setShowSheetModal(true);
    } catch (error) {
      Alert.alert('提示', '获取盘点单列表失败，请重试');
    } finally {
      setLoadingSheets(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadHistory();
      // 初始化盘点单号
      getOrCreateSheetId();
      if (params.barcode) {
        handleBarcodeQuery(params.barcode);
      }
      return () => {
        setIsCameraActive(false);
        setIsTorchOn(false);
      };
    }, [params.barcode])
  );

  const loadHistory = async () => {
    const h = await getQueryHistory();
    setHistory(h);
  };

  const handleBarcodeQuery = async (barcode: string) => {
    if (isScanning.current || barcode === lastBarcode) return;
    isScanning.current = true;
    setLastBarcode(barcode);
    setIsQuerying(true);
    setQueryError(null);
    setProduct(null);

    if (process.env.EXPO_OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    try {
      const result = await queryProductByBarcode(barcode);
      if (result) {
        setProduct(result);
        await addQueryHistory({
          id: Date.now().toString(),
          barcode,
          product_name: result.name,
          queried_at: new Date().toISOString(),
        });
        await loadHistory();
      } else {
        setQueryError('未找到该商品信息，请确认条码是否正确');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '查询失败';
      setQueryError(`查询失败：${msg}`);
    } finally {
      setIsQuerying(false);
      setTimeout(() => {
        isScanning.current = false;
      }, 1500);
    }
  };

  const onBarcodeScanned = (result: BarcodeScanningResult) => {
    if (result.data && !isScanning.current) {
      setIsCameraActive(false);
      handleBarcodeQuery(result.data);
    }
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      setQueryError('需要相册权限才能选择图片，请在系统设置中开启');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
    });
    if (!result.canceled && result.assets[0]) {
      setQueryError('图片条码解析暂不支持，请使用实时扫码或手动输入条码');
    }
  };

  const openCamera = async () => {
    if (process.env.EXPO_OS === 'web') {
      setQueryError('网页端不支持实时扫码，请使用手动输入条码或从相册选图');
      return;
    }
    if (!permission?.granted) {
      const { granted } = await requestPermission();
      if (!granted) {
        setQueryError('需要相机权限才能扫码，请在系统设置中开启相机权限');
        return;
      }
    }
    isScanning.current = false;
    setLastBarcode('');
    setProduct(null);
    setQueryError(null);
    setIsCameraActive(true);
  };

  const handleManualSearch = () => {
    const code = manualInput.trim();
    if (!code) return;
    setManualInput('');
    handleBarcodeQuery(code);
  };

  const handleHistoryItem = (item: QueryHistory) => {
    setShowHistory(false);
    handleBarcodeQuery(item.barcode);
  };

  const handleClearHistory = async () => {
    await clearQueryHistory();
    await loadHistory();
  };

  // 相机激活时全屏显示
  if (isCameraActive && process.env.EXPO_OS !== 'web') {
    return (
      <View className="flex-1 bg-black">
        <StatusBar style="light" backgroundColor="#000000" />
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          enableTorch={isTorchOn}
          barcodeScannerSettings={{
            barcodeTypes: [
              'ean13',
              'ean8',
              'qr',
              'code128',
              'code39',
              'upc_a',
              'upc_e',
              'itf14',
              'datamatrix',
            ],
          }}
          onBarcodeScanned={onBarcodeScanned}
        />
        <ScannerOverlay />
        <View
          style={{ position: 'absolute', top: insets.top + 12, left: 0, right: 0 }}
          className="flex-row items-center justify-between px-5"
        >
          <Pressable
            onPress={() => setIsCameraActive(false)}
            className="w-10 h-10 rounded-full bg-black/50 items-center justify-center"
          >
            <X size={20} color="#FFFFFF" />
          </Pressable>
          <Text className="text-white font-semibold text-base">扫码识别</Text>
          <Pressable
            onPress={() => setIsTorchOn((v) => !v)}
            className="w-10 h-10 rounded-full bg-black/50 items-center justify-center"
          >
            {isTorchOn ? (
              <Flashlight size={20} color="#FFD54F" />
            ) : (
              <FlashlightOff size={20} color="#FFFFFF" />
            )}
          </Pressable>
        </View>
        <View
          style={{ position: 'absolute', bottom: insets.bottom + 16, left: 0, right: 0 }}
          className="items-center"
        >
          <Pressable
            onPress={() => {
              setIsCameraActive(false);
              handlePickImage();
            }}
            className="flex-row items-center gap-2 bg-black/50 px-5 py-2.5 rounded-full"
          >
            <ImageIcon size={16} color="#FFFFFF" />
            <Text className="text-white text-sm">从相册选择</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="light" backgroundColor="#1565C0" />
      <View
        style={{ paddingTop: insets.top + 12, paddingBottom: 16 }}
        className="bg-primary px-5"
      >
        <Text className="text-primary-foreground text-xl font-bold">扫码查询</Text>
        <Text className="text-primary-foreground/70 text-sm mt-0.5">扫描或输入商品条码</Text>
      </View>

      {/* ⭐ 当前盘点单信息卡 */}
      <View className="bg-card mx-4 mt-3 px-4 py-3 rounded-xl border border-border flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-xs text-muted-foreground">📋 当前盘点单</Text>
          <Text className="text-sm font-bold text-foreground font-mono">
            {currentSheetId || '未创建'}
          </Text>
          <Text className="text-xs text-muted-foreground mt-0.5">
            已录 <Text className="text-primary font-semibold">{currentSheetItems}</Text> 个商品
          </Text>
        </View>
        <Pressable
          onPress={handleSwitchSheet}
          className="flex-row items-center gap-1 bg-primary/10 px-3 py-1.5 rounded-lg"
        >
          <RefreshCw size={14} color="#1565C0" />
          <Text className="text-primary text-xs font-semibold">切换</Text>
        </Pressable>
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
          <Pressable
            onPress={openCamera}
            className="bg-primary rounded-xl p-6 items-center active:opacity-80"
            style={{ borderCurve: 'continuous' }}
          >
            <ScanLine size={48} color="#FFFFFF" />
            <Text className="text-primary-foreground font-bold text-lg mt-3">点击扫码</Text>
            <Text className="text-primary-foreground/70 text-sm mt-1">
              {process.env.EXPO_OS === 'web'
                ? '网页端不支持实时扫码'
                : '支持 EAN/QR/Code128 等条码'}
            </Text>
          </Pressable>

          <View
            className="bg-card rounded-xl p-4 border border-border"
            style={{ borderCurve: 'continuous' }}
          >
            <Text className="text-sm font-semibold text-foreground mb-3">手动输入条码</Text>
            <View className="flex-row gap-2">
              <TextInput
                className="flex-1 bg-secondary rounded-lg px-3 py-2.5 text-foreground text-sm"
                placeholder="输入条码..."
                placeholderTextColor="#90A4AE"
                value={manualInput}
                onChangeText={setManualInput}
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

          <Pressable
            onPress={handlePickImage}
            className="bg-card rounded-xl p-4 border border-border flex-row items-center gap-3 active:opacity-80"
            style={{ borderCurve: 'continuous' }}
          >
            <ImageIcon size={24} color="#1565C0" />
            <View>
              <Text className="text-sm font-semibold text-foreground">从相册选图解析</Text>
              <Text className="text-xs text-muted-foreground">扫码失败时的兜底方式</Text>
            </View>
          </Pressable>

          {isQuerying && (
            <View
              className="bg-card rounded-xl p-6 border border-border items-center gap-3"
              style={{ borderCurve: 'continuous' }}
            >
              <ActivityIndicator size="large" color="#1565C0" />
              <Text className="text-muted-foreground text-sm">正在查询商品信息...</Text>
            </View>
          )}

          {queryError && (
            <View
              className="bg-destructive/10 rounded-xl p-4 border border-destructive/30"
              style={{ borderCurve: 'continuous' }}
            >
              <Text className="text-destructive text-sm font-medium">{queryError}</Text>
            </View>
          )}

          {product && !isQuerying && (
            <ProductCard product={product} barcode={lastBarcode} />
          )}

          {history.length > 0 && (
            <View
              className="bg-card rounded-xl border border-border overflow-hidden"
              style={{ borderCurve: 'continuous' }}
            >
              <View className="flex-row items-center justify-between px-4 py-3 border-b border-border">
                <View className="flex-row items-center gap-2">
                  <Clock size={16} color="#1565C0" />
                  <Text className="text-sm font-semibold text-foreground">查询历史</Text>
                </View>
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => setShowHistory((v) => !v)}
                    className="px-2 py-1"
                  >
                    <Text className="text-xs text-primary">
                      {showHistory ? '收起' : `展开(${history.length})`}
                    </Text>
                  </Pressable>
                  <Pressable onPress={handleClearHistory} className="px-2 py-1">
                    <Trash2 size={14} color="#C62828" />
                  </Pressable>
                </View>
              </View>
              {showHistory &&
                history.slice(0, 10).map((item, idx) => (
                  <Pressable
                    key={item.id}
                    onPress={() => handleHistoryItem(item)}
                    className={`flex-row items-center justify-between px-4 py-3 active:bg-secondary ${
                      idx < history.slice(0, 10).length - 1 ? 'border-b border-border' : ''
                    }`}
                  >
                    <View className="flex-1 mr-3">
                      <Text className="text-sm font-medium text-foreground" numberOfLines={1}>
                        {item.product_name}
                      </Text>
                      <Text className="text-xs text-muted-foreground mt-0.5">{item.barcode}</Text>
                    </View>
                    <Text className="text-xs text-muted-foreground">
                      {new Date(item.queried_at).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </Pressable>
                ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* 选择盘点单弹窗 */}
      <SheetSelectionModal
        visible={showSheetModal}
        sheets={unfinishedSheets}
        loading={loadingSheets}
        onSelect={handleSheetSelect}
        onClose={handleSheetModalClose}
      />
    </View>
  );
}

// 商品卡片子组件
function ProductCard({ product, barcode }: { product: Product; barcode: string }) {
  const router = useRouter();
  return (
    <Pressable
      className="bg-card rounded-xl border border-border overflow-hidden active:opacity-90"
      style={{ borderCurve: 'continuous' }}
      onPress={() =>
        router.push({ pathname: '/product-detail', params: { barcode } } as never)
      }
    >
      <View className="bg-primary/10 px-4 py-2.5 border-b border-border">
        <Text className="text-primary text-xs font-semibold">
          ✓ 查询成功 - 条码：{barcode}
        </Text>
      </View>
      <View className="p-4 gap-2">
        <Text className="text-lg font-bold text-foreground">{product.name}</Text>
        {product.spec && <InfoRow label="规格" value={product.spec} />}
        {product.unit && <InfoRow label="单位" value={product.unit} />}
        {product.category && <InfoRow label="分类" value={product.category} />}
        {product.stock !== undefined && (
          <InfoRow label="库存" value={`${product.stock}`} highlight />
        )}
        {product.price !== undefined && (
          <InfoRow label="售价" value={`¥${product.price.toFixed(2)}`} />
        )}
      </View>
      <View className="px-4 py-3 bg-secondary border-t border-border">
        <Text className="text-primary text-sm font-semibold text-center">点击录入盘点数量 →</Text>
      </View>
    </Pressable>
  );
}

function InfoRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View className="flex-row justify-between items-center">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className={`text-sm font-medium ${highlight ? 'text-primary' : 'text-foreground'}`}>
        {value}
      </Text>
    </View>
  );
}