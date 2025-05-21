import React, { useState, useMemo } from "react";
import {
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  FlatList,
  TextInput,
  Image,
  ViewProps, // Added for CustomCardProps
  TextProps, // Added for CustomCardTitleProps etc.
  TouchableOpacityProps, // Added for CustomButtonProps
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { RootState, useAppSelector } from "../redux/store";
import { MenuItemData, CategoryData } from "../interfaces";
interface CustomCardProps extends ViewProps {
  children?: React.ReactNode;
}

const CustomCard: React.FC<CustomCardProps> = ({
  className,
  children,
  ...props
}) => (
  <View
    className={`bg-white rounded-lg shadow-md border border-gray-200 ${className}`}
    {...props}
  >
    {children}
  </View>
);

const CustomCardContent: React.FC<CustomCardProps> = ({
  className,
  children,
  ...props
}) => (
  <View className={`p-4 ${className}`} {...props}>
    {children}
  </View>
);

interface CustomCardTitleProps extends TextProps {
  children?: React.ReactNode;
}

const CustomCardTitle: React.FC<CustomCardTitleProps> = ({
  className,
  children,
  ...props
}) => (
  <Text
    className={`text-lg font-semibold text-gray-800 ${className}`}
    {...props}
  >
    {children}
  </Text>
);

interface CustomCardDescriptionProps extends TextProps {
  children?: React.ReactNode;
}

const CustomCardDescription: React.FC<CustomCardDescriptionProps> = ({
  className,
  children,
  ...props
}) => (
  <Text className={`text-sm text-gray-600 ${className}`} {...props}>
    {children}
  </Text>
);

// Custom Button Component (from previous iteration of custom_ui_components)
interface CustomButtonProps extends TouchableOpacityProps {
  variant?: "primary" | "outline";
  children?: React.ReactNode;
}

const CustomButton: React.FC<CustomButtonProps> = ({
  className,
  variant = "primary",
  children,
  disabled,
  ...props
}) => {
  const baseStyle =
    "py-3 px-4 rounded-lg shadow-sm flex-row items-center justify-center active:opacity-80";
  let variantStyle = "";
  let textStyle = "";

  if (disabled) {
    variantStyle = "bg-gray-300";
    textStyle = "text-gray-500";
  } else if (variant === "primary") {
    variantStyle = "bg-[#7B3FF2]";
    textStyle = "text-white";
  } else if (variant === "outline") {
    variantStyle = "border border-[#7B3FF2] bg-transparent";
    textStyle = "text-[#7B3FF2]";
  }

  const styledChildren = React.Children.map(children, (child) => {
    if (typeof child === "string") {
      return (
        <Text className={`font-semibold text-base ${textStyle}`}>{child}</Text>
      );
    }
    if (React.isValidElement(child) && child.type === Text) {
      const originalChildClassName = (child.props as TextProps).className || "";
      return React.cloneElement(child as React.ReactElement<TextProps>, {
        className: `${originalChildClassName} ${textStyle} font-semibold text-base`,
      });
    }
    return child;
  });

  return (
    <TouchableOpacity
      className={`${baseStyle} ${variantStyle} ${className}`}
      disabled={disabled}
      {...props}
    >
      {styledChildren}
    </TouchableOpacity>
  );
};

// POS Screen Code
interface OrderItem extends MenuItemData {
  quantity: number;
}

interface POSItemCardProps {
  item: MenuItemData;
  onPress: () => void;
}

const POSItemCard: React.FC<POSItemCardProps> = ({ item, onPress }) => {
  return (
    <TouchableOpacity onPress={onPress} className="mr-3 mb-3 active:opacity-75">
      <CustomCard className="w-36">
        <Image />
        {/* Content directly inside CustomCard, or wrap with CustomCardContent if preferred */}
        <View className="p-2">
          <CustomCardTitle
            className="text-sm truncate leading-tight"
            numberOfLines={1}
          >
            {item.name}
          </CustomCardTitle>
          <CustomCardDescription className="text-xs mt-0.5">
            ${item.price.toFixed(2)}
          </CustomCardDescription>
        </View>
      </CustomCard>
    </TouchableOpacity>
  );
};

interface CategorySectionProps {
  category: CategoryData;
  items: MenuItemData[];
  onAddItemToOrder: (item: MenuItemData) => void;
}

const CategorySection: React.FC<CategorySectionProps> = ({
  category,
  items,
  onAddItemToOrder,
}) => {
  const itemsInCategory = useMemo(() => {
    return items.filter(
      (item) =>
        item.category_id === category.category_id && item.status_id === 1,
    );
  }, [items, category.category_id]);

  if (itemsInCategory.length === 0) {
    return null;
  }

  return (
    <View className="mb-6">
      <Text className="text-xl font-bold mb-3 px-4 text-gray-800">
        {category.name}
      </Text>
      <FlatList
        data={itemsInCategory}
        renderItem={({ item }) => (
          <POSItemCard item={item} onPress={() => onAddItemToOrder(item)} />
        )}
        keyExtractor={(item) => item.item_id!.toString()}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, minHeight: 130 }} // Adjusted minHeight
        className="pb-2"
      />
    </View>
  );
};

const OrdersScreen = () => {
  const categories = useAppSelector(
    (state: RootState) => state.restaurant.Categories,
  );
  const menuItems = useAppSelector(
    (state: RootState) => state.restaurant.MenuItems,
  );

  const [currentOrder, setCurrentOrder] = useState<OrderItem[]>([]);
  const [customerName, setCustomerName] = useState("");

  const handleAddItemToOrder = (itemToAdd: MenuItemData) => {
    setCurrentOrder((prevOrder) => {
      const existingItem = prevOrder.find(
        (item) => item.item_id === itemToAdd.item_id,
      );
      if (existingItem) {
        return prevOrder.map((item) =>
          item.item_id === itemToAdd.item_id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      } else {
        return [...prevOrder, { ...itemToAdd, quantity: 1 }];
      }
    });
  };

  const handleRemoveItemFromOrder = (itemId: number) => {
    setCurrentOrder((prevOrder) => {
      const existingItem = prevOrder.find((item) => item.item_id === itemId);
      if (existingItem && existingItem.quantity > 1) {
        return prevOrder.map((item) =>
          item.item_id === itemId
            ? { ...item, quantity: item.quantity - 1 }
            : item,
        );
      } else {
        return prevOrder.filter((item) => item.item_id !== itemId);
      }
    });
  };

  const calculateSubtotal = () => {
    return currentOrder.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
  };

  const subtotal = useMemo(calculateSubtotal, [currentOrder]);
  const taxRate = 0.08;
  const tax = useMemo(() => subtotal * taxRate, [subtotal, taxRate]);
  const total = useMemo(() => subtotal + tax, [subtotal, tax]);

  return (
    <GestureHandlerRootView className="flex-1">
      <SafeAreaView
        className="flex-1 bg-gray-50" // Using Tailwind direct color
        edges={["bottom", "left", "right"]}
      >
        <View className="flex-row flex-1">
          <View className="flex-1">
            <Text className="bg-[#7B3FF2] text-white font-bold text-3xl text-center p-4">
              Point of Sale
            </Text>
            <ScrollView className="flex-1 px-0 py-4">
              {categories && categories.length > 0 ? (
                categories.map((category) => (
                  <CategorySection
                    key={category.category_id}
                    category={category}
                    items={menuItems}
                    onAddItemToOrder={handleAddItemToOrder}
                  />
                ))
              ) : (
                <Text className="text-center text-gray-500 p-4">
                  No categories loaded.
                </Text>
              )}
            </ScrollView>
          </View>

          <CustomCard className="w-80 border-l border-t-0 border-b-0 border-r-0 rounded-none shadow-lg">
            {/* Content for the sidebar card */}
            <View className="flex-1 flex flex-col">
              {" "}
              {/* Ensure sidebar card content can grow and shrink */}
              <View className="p-4 border-b border-gray-200">
                <Text className="text-2xl font-bold text-gray-800 mb-3">
                  Current Order
                </Text>
                <TextInput
                  placeholder="Customer Name (Optional)"
                  value={customerName}
                  onChangeText={setCustomerName}
                  className="border border-gray-300 rounded-md p-2 text-gray-800 bg-white placeholder-gray-400"
                  placeholderTextColor="rgb(156,163,175)"
                />
              </View>
              <FlatList
                data={currentOrder}
                keyExtractor={(item) => item.item_id!.toString()}
                renderItem={({ item }) => (
                  <View className="flex-row justify-between items-center p-3 border-b border-gray-200">
                    <View className="flex-1">
                      <Text className="font-semibold text-gray-800">
                        {item.name}
                      </Text>
                      <Text className="text-xs text-gray-500">
                        ${item.price.toFixed(2)} x {item.quantity}
                      </Text>
                    </View>
                    <Text className="font-semibold text-gray-800 mr-2">
                      ${(item.price * item.quantity).toFixed(2)}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleRemoveItemFromOrder(item.item_id!)}
                      className="p-1"
                    >
                      <Text className="text-red-600 text-xs">Remove</Text>
                    </TouchableOpacity>
                  </View>
                )}
                ListEmptyComponent={
                  <Text className="text-center text-gray-500 p-4">
                    No items added yet.
                  </Text>
                }
                className="flex-grow" // Use flex-grow instead of flex-1 for FlatList inside a flex container
              />
              <View className="p-4 border-t border-gray-200 mt-auto">
                {" "}
                {/* Footer pushed to bottom */}
                <View className="flex-row justify-between mb-1">
                  <Text className="text-gray-600">Subtotal:</Text>
                  <Text className="text-gray-800 font-medium">
                    ${subtotal.toFixed(2)}
                  </Text>
                </View>
                <View className="flex-row justify-between mb-1">
                  <Text className="text-gray-600">
                    Tax ({(taxRate * 100).toFixed(0)}%):
                  </Text>
                  <Text className="text-gray-800 font-medium">
                    ${tax.toFixed(2)}
                  </Text>
                </View>
                <View className="flex-row justify-between mb-3">
                  <Text className="text-lg font-bold text-gray-800">
                    Total:
                  </Text>
                  <Text className="text-lg font-bold text-gray-800">
                    ${total.toFixed(2)}
                  </Text>
                </View>
                <View className="flex-row space-x-2">
                  <CustomButton variant="outline" className="flex-1">
                    Discount
                  </CustomButton>
                  <CustomButton variant="primary" className="flex-1">
                    Charge
                  </CustomButton>
                </View>
              </View>
            </View>
          </CustomCard>
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
};

export default OrdersScreen;
