import { View, TextInput } from "react-native"

export default function SearchBar({ searchText, setSearchText, backgroundText }: { searchText: string, setSearchText: (text: string) => void, backgroundText: string }) {
    return (
        <View className="flex-1 px-2.5 border-2 rounded-[18px] border-[rgba(75,75,100,0.15)]">
            <TextInput
                className="text-backgroundText text-xl p-4"
                onChangeText={setSearchText}
                value={searchText}
                placeholder="Search items..."
                placeholderTextColor={backgroundText}
            />
        </View>
    )


}