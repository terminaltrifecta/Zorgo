import { ReactNode, useEffect, useState } from "react";
import { Keyboard, ScrollView, useWindowDimensions, View } from "react-native";

export function KeyboardAwareScreen({
	children,
	spaceHeight,
	centerWhenKeyboardHidden = true,
	keyboardPaddingBottom = 96,
	restingPaddingBottom = 160,
	applyKeyboardInset = true,
}: {
	children: ReactNode;
	spaceHeight: number;
	centerWhenKeyboardHidden?: boolean;
	keyboardPaddingBottom?: number;
	restingPaddingBottom?: number;
	applyKeyboardInset?: boolean;
}) {
	const { height } = useWindowDimensions();
	const screenHeight = (height - spaceHeight)
	const [keyboardHeight, setKeyboardHeight] = useState(0);
	const keyboardVisible = keyboardHeight > 0;
	const visibleHeight = Math.max(screenHeight - keyboardHeight, 240);

	useEffect(() => {
		const showSubscription = Keyboard.addListener("keyboardDidShow", (event) => {
			setKeyboardHeight(event.endCoordinates.height);
		});
		const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
			setKeyboardHeight(0);
		});

		return () => {
			showSubscription.remove();
			hideSubscription.remove();
		};
	}, []);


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
				>
					{children}
				</View>
			</ScrollView>
		</View>
	);
}
