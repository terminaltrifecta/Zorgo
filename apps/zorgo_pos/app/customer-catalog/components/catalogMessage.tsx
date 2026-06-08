import type { ReactNode } from "react";
import { View } from "react-native";

export default function CatalogMessage({
	children,
	centered,
}: {
	children: ReactNode;
	centered?: boolean;
}) {
	if (centered)
		return (
			<View className="flex-1 items-center justify-center px-6">{children}</View>
		);
	return <View className="mt-8">{children}</View>;
}
