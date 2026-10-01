import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, ActivityIndicator } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import {
    fetchPlaceDetails,
    fetchPlaceSuggestions,
    type PlaceSuggestion,
} from "@zorgo/universal/lib/maps/googlePlaces";
import { uuid } from "@zorgo/universal/utils/misc";
import type { Coordinates } from "@zorgo/universal/utils/orderUtils";

const DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 3;

interface DeliveryAddressModalProps {
    initialAddress?: string;
    /** Biases suggestions toward the ordering location. */
    bias?: (Coordinates & { radiusMiles: number }) | null;
    onConfirm: (address: string, coords: Coordinates | null) => void;
}

export default function DeliveryAddressModal({
    initialAddress = "",
    bias,
    onConfirm,
}: DeliveryAddressModalProps) {
    const [query, setQuery] = useState(initialAddress);
    const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [isResolving, setIsResolving] = useState(false);
    const [showWarning, setShowWarning] = useState(false);
    const close = useModalStore((state) => state.close);

    // One token per address-entry session: shared by every autocomplete call and the
    // final details lookup, which is what makes Google bill the pair as one session
    // instead of per keystroke. Rotated after each completed selection.
    const sessionToken = useRef(uuid());
    // A selection fills the input, which would otherwise retrigger the search.
    const suppressSearch = useRef(false);

    useEffect(() => {
        if (suppressSearch.current) {
            suppressSearch.current = false;
            return;
        }
        if (query.trim().length < MIN_QUERY_LENGTH) {
            setSuggestions([]);
            setIsSearching(false);
            return;
        }

        let cancelled = false;
        setIsSearching(true);
        const timer = setTimeout(async () => {
            const results = await fetchPlaceSuggestions(
                query.trim(),
                sessionToken.current,
                bias,
            );
            if (cancelled) return;
            setSuggestions(results);
            setIsSearching(false);
        }, DEBOUNCE_MS);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query, bias]);

    const handleSelect = async (suggestion: PlaceSuggestion) => {
        setIsResolving(true);
        const place = await fetchPlaceDetails(
            suggestion.placeId,
            sessionToken.current,
        );
        setIsResolving(false);

        // Selection ends the billing session either way.
        sessionToken.current = uuid();
        suppressSearch.current = true;
        setSuggestions([]);

        if (place) {
            setQuery(place.address);
            onConfirm(place.address, { lat: place.lat, lng: place.lng });
            close();
            return;
        }
        // Details failed — keep what they picked as text so the order isn't blocked.
        setQuery(suggestion.description);
    };

    // Typed freehand without picking a suggestion: no coordinates, so range
    // validation can't run. Allowed — a real address Google doesn't know still
    // needs to be deliverable.
    const handleConfirmTyped = () => {
        const trimmed = query.trim();
        if (trimmed.length === 0) {
            setShowWarning(true);
            return;
        }
        setShowWarning(false);
        onConfirm(trimmed, null);
        close();
    };

    // No flex-1 here: compactDialogCard sets width only, so the card's height comes
    // from its content. A flex child would resolve to zero and collapse the dialog.
    return (
        <View className="p-6">
                <Text className="text-white text-2xl font-semibold mb-4">
                    Delivery Address
                </Text>
                {showWarning && (
                    <Text className="text-red-500 mb-2 text-lg">
                        Enter an address to continue.
                    </Text>
                )}
                <TextInput
                    value={query}
                    onChangeText={(text) => {
                        setQuery(text);
                        setShowWarning(false);
                    }}
                    placeholder="Start typing an address"
                    placeholderTextColor="rgba(255,255,255,0.5)"
                    className="px-4 py-4 border-2 rounded-xl border-faintWhite text-2xl text-white"
                    autoFocus
                />

                {(isSearching || isResolving) && (
                    <ActivityIndicator className="mt-3" color="white" />
                )}

                {suggestions.length > 0 && (
                    <View className="mt-2 rounded-xl border-2 border-faintWhite overflow-hidden">
                        {suggestions.map((suggestion) => (
                            <Pressable
                                key={suggestion.placeId}
                                className="px-4 py-3 border-b border-faintWhite"
                                disabled={isResolving}
                                onPress={() => void handleSelect(suggestion)}
                            >
                                <Text className="text-white text-lg" numberOfLines={2}>
                                    {suggestion.description}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                )}

                <Pressable
                    className="p-4 bg-primary rounded-xl mt-4 border-2 border-faintWhite"
                    style={{ elevation: 10 }}
                    onPress={handleConfirmTyped}
                >
                    <Text className="text-primaryText text-center text-xl font-semibold">
                        Use this address
                    </Text>
                </Pressable>
        </View>
    );
}
