import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppSelector, useAppDispatch } from "../redux/store";
import {
  fetchTemplatesThunk,
  setActiveTemplate,
  selectActiveTemplate,
  selectTemplatesByType,
  type TemplateType,
} from "../redux/slices/receiptSlice";

const templateTypeLabels: Record<TemplateType, string> = {
  CUSTOMER_SALE: "Customer Receipt",
  KITCHEN_ORDER: "Kitchen Order",
  SUPPLIER_ORDER: "Supplier Order",
};

interface TemplateSelectorProps {
  onTemplateChange?: (templateId: string) => void;
}

export const TemplateSelector: React.FC<TemplateSelectorProps> = ({
  onTemplateChange,
}) => {
  const dispatch = useAppDispatch();
  const [showModal, setShowModal] = useState(false);
  const [selectedType, setSelectedType] =
    useState<TemplateType>("CUSTOMER_SALE");

  const { templates, isLoadingTemplates, error, activeTemplateId } =
    useAppSelector((state) => state.receipt);

  const activeTemplate = useAppSelector(selectActiveTemplate);
  const templatesOfType = useAppSelector((state) =>
    selectTemplatesByType(state, selectedType)
  );

  // Load templates on mount
  useEffect(() => {
    if (templates.length === 0 && !isLoadingTemplates) {
      console.log("🔄 TemplateSelector: Loading templates...");
      dispatch(fetchTemplatesThunk());
    }
  }, [dispatch, templates.length, isLoadingTemplates]);

  const handleTemplateSelect = (templateId: string) => {
    console.log("📝 TemplateSelector: Template selected:", templateId);
    dispatch(setActiveTemplate(templateId));
    onTemplateChange?.(templateId);
    setShowModal(false);
  };

  const handleRefresh = () => {
    console.log("🔄 TemplateSelector: Refreshing templates...");
    dispatch(fetchTemplatesThunk());
  };

  if (error) {
    return (
      <View className="bg-white rounded-xl p-4 border border-red-200">
        <View className="flex-row items-center justify-between mb-2">
          <Text className="text-lg font-semibold text-red-600">
            Template Error
          </Text>
          <TouchableOpacity onPress={handleRefresh} className="p-1">
            <Ionicons name="refresh" size={20} color="#DC2626" />
          </TouchableOpacity>
        </View>
        <Text className="text-red-500 text-sm">{error}</Text>
        <Text className="text-gray-500 text-xs mt-1">
          Receipts will use fallback template
        </Text>
      </View>
    );
  }

  return (
    <>
      <View className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-lg font-semibold text-gray-800">
            Receipt Template
          </Text>
          <TouchableOpacity
            onPress={handleRefresh}
            className="p-1"
            disabled={isLoadingTemplates}
          >
            <Ionicons
              name="refresh"
              size={20}
              color={isLoadingTemplates ? "#9CA3AF" : "#6B7280"}
            />
          </TouchableOpacity>
        </View>

        {isLoadingTemplates ? (
          <View className="flex-row items-center justify-center py-4">
            <ActivityIndicator
              size="small"
              color="#7B3FF2"
              style={{ marginRight: 8 }}
            />
            <Text className="text-gray-500">Loading templates...</Text>
          </View>
        ) : (
          <TouchableOpacity
            onPress={() => setShowModal(true)}
            className="flex-row items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
            activeOpacity={0.7}
          >
            <View className="flex-1">
              <Text className="font-medium text-gray-800">
                {activeTemplate?.template_name || "Default Template"}
              </Text>
              <Text className="text-sm text-gray-500">
                {activeTemplate?.purpose
                  ? templateTypeLabels[activeTemplate.purpose as TemplateType]
                  : "Customer Receipt"}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={20} color="#6B7280" />
          </TouchableOpacity>
        )}

        <Text className="text-xs text-gray-500 mt-2">
          {templates.length} template{templates.length !== 1 ? "s" : ""}{" "}
          available
        </Text>
      </View>

      {/* Template Selection Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowModal(false)}
      >
        <View className="flex-1 bg-gray-50">
          {/* Header */}
          <View className="bg-[#7B3FF2] pt-12 pb-6 px-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-white font-bold text-xl">
                Select Template
              </Text>
              <TouchableOpacity
                onPress={() => setShowModal(false)}
                className="w-8 h-8 items-center justify-center rounded-full bg-white/20"
              >
                <Ionicons name="close" size={20} color="white" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Template Type Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="px-4 py-3 bg-white border-b border-gray-200"
          >
            {Object.entries(templateTypeLabels).map(([type, label]) => {
              const isSelected = selectedType === type;
              const typeTemplates = templates.filter((t) => t.purpose === type);

              return (
                <TouchableOpacity
                  key={type}
                  onPress={() => setSelectedType(type as TemplateType)}
                  className={`px-4 py-2 rounded-full mr-3 ${
                    isSelected
                      ? "bg-[#7B3FF2] border-2 border-[#7B3FF2]"
                      : "bg-gray-100 border-2 border-gray-200"
                  }`}
                  activeOpacity={0.7}
                >
                  <Text
                    className={`font-medium ${
                      isSelected ? "text-white" : "text-gray-700"
                    }`}
                  >
                    {label} ({typeTemplates.length})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Templates List */}
          <ScrollView className="flex-1 px-4 py-4">
            {templatesOfType.length === 0 ? (
              <View className="items-center justify-center py-8">
                <Ionicons
                  name="document-text-outline"
                  size={48}
                  color="#9CA3AF"
                />
                <Text className="text-gray-500 text-lg font-medium mt-4">
                  No {templateTypeLabels[selectedType]} templates
                </Text>
                <Text className="text-gray-400 text-sm text-center mt-2">
                  Templates can be created in the Zorgo dashboard
                </Text>
              </View>
            ) : (
              <View className="space-y-3">
                {templatesOfType.map((template) => {
                  const isSelected = template.template_id === activeTemplateId;

                  return (
                    <TouchableOpacity
                      key={template.template_id}
                      onPress={() => handleTemplateSelect(template.template_id)}
                      className={`p-4 rounded-xl border-2 ${
                        isSelected
                          ? "border-[#7B3FF2] bg-purple-50"
                          : "border-gray-200 bg-white"
                      } shadow-sm`}
                      activeOpacity={0.7}
                    >
                      <View className="flex-row items-center justify-between">
                        <View className="flex-1">
                          <Text
                            className={`font-semibold text-lg ${
                              isSelected ? "text-[#7B3FF2]" : "text-gray-800"
                            }`}
                          >
                            {template.template_name}
                          </Text>
                          <Text className="text-gray-500 text-sm">
                            ID: {template.template_id}
                          </Text>
                        </View>

                        {isSelected && (
                          <View className="w-6 h-6 rounded-full bg-[#7B3FF2] items-center justify-center">
                            <Ionicons
                              name="checkmark"
                              size={16}
                              color="white"
                            />
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
};
