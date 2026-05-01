import { ReactNode } from "react";
import { ScrollView, View } from "react-native";

export function KeyboardAwareScreen({
	children,
	keyboardHeight,
	screenHeight,
	contentMaxWidth = 560,
	centerWhenKeyboardHidden = true,
	keyboardPaddingBottom = 96,
	restingPaddingBottom = 160,
	applyKeyboardInset = true,
}: {
	children: ReactNode;
	keyboardHeight: number;
	screenHeight: number;
	contentMaxWidth?: number;
	centerWhenKeyboardHidden?: boolean;
	keyboardPaddingBottom?: number;
	restingPaddingBottom?: number;
	applyKeyboardInset?: boolean;
}) {
	const keyboardVisible = keyboardHeight > 0;
	const visibleHeight = Math.max(screenHeight - keyboardHeight, 240);

	return (
		<View
			className="h-full w-full"
			style={{ paddingBottom: applyKeyboardInset ? keyboardHeight : 0 }}
		>
			<ScrollView
				className="w-full"
				contentContainerStyle={{
					flexGrow: 1,
					justifyContent:
						keyboardVisible || !centerWhenKeyboardHidden
							? "flex-start"
							: "center",
					minHeight: visibleHeight,
					paddingBottom: keyboardVisible
						? keyboardPaddingBottom
						: restingPaddingBottom,
					paddingHorizontal: 32,
					paddingTop: keyboardVisible ? 24 : 32,
				}}
				keyboardDismissMode="none"
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={true}
			>
				<View
					className="w-full self-center"
					style={{ maxWidth: contentMaxWidth }}
				>
					{children}
				</View>
			</ScrollView>
		</View>
	);
}
