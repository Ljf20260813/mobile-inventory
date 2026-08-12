import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  FlatList,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { CheckCircle2, Circle, Plus, X } from 'lucide-react-native';
import type { InventoryRecord } from '@/types/types';

interface Props {
  visible: boolean;
  sheets: InventoryRecord[];
  loading: boolean;
  onSelect: (sheetId: string | 'new') => void;
  onClose: () => void;
}

export default function SheetSelectionModal({ 
  visible, 
  sheets, 
  loading,
  onSelect, 
  onClose 
}: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(
    sheets.length > 0 ? sheets[0].id : null
  );

  const handleClose = () => {
    setSelectedId(sheets.length > 0 ? sheets[0].id : null);
    onClose();
  };

  const statusMap: Record<number, string> = {
    0: '盘点中',
    1: '已审核',
    2: '已完成',
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View className="flex-1 bg-black/50 justify-end">
        <View className="bg-white rounded-t-3xl px-4 pt-4 pb-8 max-h-[75%]">
          {/* 手柄 */}
          <View className="w-12 h-1 bg-gray-300 rounded-full self-center mb-4" />
          
          {/* 标题 */}
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-xl font-bold text-foreground">📋 选择盘点单</Text>
            <Pressable onPress={handleClose} className="p-1">
              <X size={24} color="#78909C" />
            </Pressable>
          </View>
          <Text className="text-sm text-muted-foreground mb-4">
            请选择要继续录入的盘点单，或创建新单
          </Text>

          {/* 列表 */}
          {loading ? (
            <View className="py-12 items-center">
              <ActivityIndicator size="large" color="#1565C0" />
              <Text className="text-muted-foreground mt-2">加载中...</Text>
            </View>
          ) : (
            <FlatList
              data={sheets}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const isSelected = selectedId === item.id;
                return (
                  <Pressable
                    onPress={() => setSelectedId(item.id)}
                    className={`flex-row items-center p-3 rounded-xl mb-2 border ${
                      isSelected ? 'border-primary bg-primary/5' : 'border-border'
                    }`}
                  >
                    {isSelected ? (
                      <CheckCircle2 size={22} color="#1565C0" />
                    ) : (
                      <Circle size={22} color="#90A4AE" />
                    )}
                    <View className="ml-3 flex-1">
                      <Text className="text-sm font-semibold text-foreground">
                        {item.name || '盘点单'}
                      </Text>
                      <Text className="text-xs text-muted-foreground">
                        单号：{item.id}　创建：{item.createdAt || '未知'}
                      </Text>
                      <Text className="text-xs text-muted-foreground">
                        状态：{statusMap[item.status] || '未知'}　已录 {item.totalItems || 0} 个商品
                      </Text>
                    </View>
                    {isSelected && (
                      <Text className="text-xs text-primary font-medium">使用中</Text>
                    )}
                  </Pressable>
                );
              }}
            />
          )}

          {/* 创建新单 */}
          <Pressable
            onPress={() => {
              setSelectedId('new');
              onSelect('new');
            }}
            className="flex-row items-center p-3 rounded-xl border border-dashed border-primary mt-2"
          >
            <Plus size={22} color="#1565C0" />
            <Text className="ml-3 text-primary font-semibold">创建新盘点单</Text>
          </Pressable>

          {/* 清空单号（不使用任何单号） */}
          <Pressable
            onPress={() => {
              onSelect('clear');
            }}
            className="flex-row items-center p-3 rounded-xl border border-red-200 bg-red-50 mt-2"
          >
            <X size={20} color="#C62828" />
            <Text className="ml-3 text-red-600 font-semibold">不使用任何单号，重新开始</Text>
          </Pressable>

          {/* 确定按钮 */}
          <View className="flex-row gap-3 mt-4">
            <Pressable
              onPress={handleClose}
              className="flex-1 py-3 items-center bg-secondary rounded-xl"
            >
              <Text className="text-foreground font-semibold">取消</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (selectedId) {
                  onSelect(selectedId);
                }
              }}
              className="flex-1 py-3 items-center bg-primary rounded-xl"
            >
              <Text className="text-white font-semibold">确定使用</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}