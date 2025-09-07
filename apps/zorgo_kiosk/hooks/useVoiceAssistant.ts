import { useState, useEffect } from "react";
import { Alert, Platform } from "react-native";
import * as Speech from "expo-speech";
import axios from "axios";
import { request, check, PERMISSIONS, RESULTS } from "react-native-permissions";

import { useAppDispatch, useAppSelector } from "../app/redux/store";
import {
  startItemCustomization,
  saveItemToCart,
} from "../app/redux/slices/salesSlice";
import { RootState } from "../app/redux/store";
import { MenuItemData, CartItemData } from "../app/interfaces";
import Voice, {
  SpeechErrorEvent,
  SpeechResultsEvent,
} from "@react-native-community/voice";

const API_URL = "https://voice-api-production-5699.up.railway.app";

export const useVoiceAssistant = (debugMode: boolean = true) => {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<"idle" | "listening" | "processing">(
    "idle"
  );
  const [error, setError] = useState("");
  const [transcribedText, setTranscribedText] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [userStoppedRecording, setUserStoppedRecording] = useState(false);

  const { userId, menuItems } = useAppSelector((state: RootState) => ({
    userId: state.session.currentSession?.user.id,
    menuItems: state.restaurant.MenuItems,
  }));

  const speak = (text: string) => {
    // Use improved voice settings for better quality
    Speech.speak(text, {
      rate: 0.9,
      pitch: 1.1,
      voice:
        Platform.OS === "ios"
          ? "com.apple.ttsbundle.Samantha-compact"
          : "en-us-x-sfg#female_2-local",
    });
  };

  const speakText = async (text: string) => {
    if (!text.trim()) return;

    setIsSpeaking(true);

    // Use expo-speech with improved voice settings
    Speech.speak(text, {
      rate: 0.9,
      pitch: 1.1,
      voice:
        Platform.OS === "ios"
          ? "com.apple.ttsbundle.Samantha-compact"
          : "en-us-x-sfg#female_2-local",
      onDone: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const stopSpeaking = () => {
    Speech.stop();
    setIsSpeaking(false);
  };

  const processOrderText = async (text: string) => {
    const timestamp = new Date().toISOString();

    if (debugMode) {
      console.group(`🎤 [${timestamp}] processOrderText - Starting`);
      console.log("📝 Input text:", text);
      console.log("👤 User ID:", userId);
      console.log("🏪 Franchise ID:", 3);
    }

    if (!userId) {
      if (debugMode) {
        console.log("❌ No user ID - stopping process");
        console.groupEnd();
      }
      speak("I'm sorry, please log in and select a location first.");
      setStatus("idle");
      return;
    }

    setStatus("processing");
    const startTime = Date.now();

    try {
      const requestPayload = {
        input: text,
        franchise_id: 3,
      };

      if (debugMode) {
        console.log("📤 API Request:", {
          url: API_URL + "/voice-order",
          method: "POST",
          payload: requestPayload,
        });
      }

      const { data } = await axios.post(
        API_URL + "/voice-order",
        requestPayload
      );

      const processingTime = Date.now() - startTime;

      if (debugMode) {
        console.log("📥 API Response received:", {
          processingTime: `${processingTime}ms`,
          fullResponse: data,
          hasConfirmation: !!data.confirmation,
          hasItems: !!data.items,
          itemsCount: data.items?.length || 0,
        });
      }

      // Handle response text (checking both possible response fields)
      const responseText = data.confirmation || data.responseText;
      if (responseText) {
        if (debugMode) {
          console.log("🔊 Speaking response:", responseText);
        }
        speak(responseText);
      } else if (debugMode) {
        console.log("⚠️ No response text found in API response");
      }

      // Handle cart items (checking both possible item fields)
      const items = data.items; //array of variant IDs (item_id from items table)
      if (items && items.length > 0) {
        if (debugMode) {
          console.log("🛒 Processing cart items (variant IDs):", items);
        }

        // Handle adding all the ITEMS to the cart based on the array of variant IDs
        items.forEach((variantId: number) => {
          // Find the menu item that contains this variant
          let foundMenuItem: MenuItemData | undefined;
          let foundVariant: MenuItemData["variants"][0] | undefined;

          for (const menuItem of menuItems) {
            const variant = menuItem.variants.find(
              (v) => v.item_id === variantId
            );
            if (variant) {
              foundMenuItem = menuItem;
              foundVariant = variant;
              if (debugMode) {
                console.log(`🎯 Found match: Base Item "${menuItem.name}" -> Variant "${variant.name}" (ID: ${variantId})`);
              }
              break;
            }
          }

          if (foundMenuItem && foundVariant) {
            // Create cart item with default configuration (no customizations)
            const cartItem: CartItemData = {
              stagingOrderItemId: Date.now() + Math.random() + variantId,
              base_item_id: foundMenuItem.base_item_id,
              item_id: foundVariant.item_id, // Use the specific variant that was ordered
              item_name: foundVariant.name,
              quantity: 1, // Default quantity
              base_price: Math.round(foundVariant.price * 100), // Convert variant price to cents
              components: [], // No customizations - default configuration
              image: foundVariant.image,
              category_id: foundMenuItem.category_id,
            };

            dispatch(saveItemToCart(cartItem));

            if (debugMode) {
              console.log(
                `✅ Added item to cart: ${foundVariant.name} (Variant ID: ${variantId})`
              );
            }
          } else {
            if (debugMode) {
              console.warn(
                `⚠️ Menu item variant not found for ID: ${variantId}`
              );
            }
          }
        });
      } else if (debugMode) {
        console.log("⚠️ No items found in API response");
      }

      if (debugMode) {
        console.log("✅ processOrderText completed successfully");
        console.groupEnd();
      }
    } catch (err) {
      const processingTime = Date.now() - startTime;

      if (debugMode) {
        console.log("❌ API Error occurred:", {
          processingTime: `${processingTime}ms`,
          errorType: err instanceof Error ? err.constructor.name : typeof err,
          errorMessage: err instanceof Error ? err.message : String(err),
        });
      }

      console.error("Error processing order:", err);

      // Enhanced error logging
      if (axios.isAxiosError(err)) {
        if (debugMode) {
          console.log("🌐 Axios Error Details:", {
            status: err.response?.status,
            statusText: err.response?.statusText,
            data: err.response?.data,
            headers: err.response?.headers,
            config: {
              url: err.config?.url,
              method: err.config?.method,
              data: err.config?.data,
            },
            code: err.code,
            message: err.message,
          });
        }

        if (err.response?.status === 404) {
          speak(
            "I couldn't find that item on the menu. Please try describing it differently."
          );
        } else if (err.response?.status && err.response?.status >= 500) {
          speak(
            "Our ordering service is temporarily unavailable. Please try again in a moment."
          );
        } else if (err.code === "NETWORK_ERROR") {
          speak(
            "I'm having trouble connecting. Please check your internet connection and try again."
          );
        } else {
          speak("I had trouble with that request. Please try again.");
        }
      } else {
        if (debugMode) {
          console.log("🔥 Non-Axios Error:", {
            error: err,
            stack: err instanceof Error ? err.stack : "No stack trace",
          });
        }
        speak("I had trouble with that request. Please try again.");
      }

      if (debugMode) {
        console.groupEnd();
      }
    } finally {
      setStatus("idle");
    }
  };

  const onSpeechResults = (e: SpeechResultsEvent) => {
    const timestamp = new Date().toISOString();
    const text = e.value?.[0] || "";
    const allResults = e.value || [];

    if (debugMode) {
      console.group(`🎙️ [${timestamp}] onSpeechResults`);
      console.log("📝 Speech results received:", {
        primaryText: text,
        allResults: allResults,
        resultCount: allResults.length,
        hasText: !!text,
      });
    }

    if (text) {
      setTranscribedText(text);
      if (debugMode) {
        console.log("✅ Text stored for processing:", text);
      }
      // Always just store the text - never process automatically during speech
      // Processing will happen when user stops recording (in stopListening)
    } else if (debugMode) {
      console.log("⚠️ No text received from speech recognition");
    }

    if (debugMode) {
      console.groupEnd();
    }
  };

  const onSpeechError = (e: SpeechErrorEvent) => {
    const timestamp = new Date().toISOString();
    const errorMessage = e.error?.message || "Unknown speech error";

    if (debugMode) {
      console.group(`❌ [${timestamp}] onSpeechError`);
      console.log("🔥 Speech error details:", {
        errorMessage,
        errorCode: e.error?.code,
        fullError: e.error,
        eventData: e,
      });
    }

    console.error(
      "Speech recognition error:",
      errorMessage,
      "Error code:",
      e.error?.code
    );

    // Handle specific error cases
    if (
      errorMessage.includes("permission") ||
      errorMessage.includes("denied") ||
      errorMessage.includes("authorize")
    ) {
      Alert.alert(
        "Permissions Required",
        "Voice ordering needs microphone and speech recognition permissions. Please enable them in your device settings.",
        [{ text: "OK", style: "default" }]
      );
    } else if (
      errorMessage.includes("network") ||
      errorMessage.includes("connection")
    ) {
      speak(
        "I'm having trouble connecting. Please check your internet connection and try again."
      );
    } else if (
      errorMessage.includes("No speech input") ||
      errorMessage.includes("timeout")
    ) {
      speak("I didn't hear anything. Please try again.");
    } else {
      // Log the full error for debugging
      console.error("Unhandled speech error:", {
        message: errorMessage,
        code: e.error?.code,
        fullError: e.error,
      });
      setError(errorMessage);
    }

    setStatus("idle");

    if (debugMode) {
      console.log("🔄 Status set to idle after speech error");
      console.groupEnd();
    }
  };

  useEffect(() => {
    Voice.onSpeechResults = onSpeechResults;
    Voice.onSpeechError = onSpeechError;

    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
    };
  }, [userId]);

  const ensureVoicePermissions = async (): Promise<boolean> => {
    if (Platform.OS === "ios") {
      try {
        // Check Microphone permission
        let micStatus = await check(PERMISSIONS.IOS.MICROPHONE);
        if (micStatus !== RESULTS.GRANTED) {
          micStatus = await request(PERMISSIONS.IOS.MICROPHONE);
        }

        // Check Speech Recognition permission
        let speechStatus = await check(PERMISSIONS.IOS.SPEECH_RECOGNITION);
        if (speechStatus !== RESULTS.GRANTED) {
          speechStatus = await request(PERMISSIONS.IOS.SPEECH_RECOGNITION);
        }

        const hasPermissions =
          micStatus === RESULTS.GRANTED && speechStatus === RESULTS.GRANTED;

        if (!hasPermissions) {
          console.log("Voice permissions denied:", { micStatus, speechStatus });
        }

        return hasPermissions;
      } catch (error) {
        console.error("Error checking voice permissions:", error);
        return false;
      }
    } else if (Platform.OS === "android") {
      try {
        // Check and request microphone permission for Android
        let micStatus = await check(PERMISSIONS.ANDROID.RECORD_AUDIO);
        if (micStatus !== RESULTS.GRANTED) {
          micStatus = await request(PERMISSIONS.ANDROID.RECORD_AUDIO);
        }
        return micStatus === RESULTS.GRANTED;
      } catch (error) {
        console.error("Error checking Android microphone permission:", error);
        return false;
      }
    }

    return false;
  };

  const startListening = async () => {
    const timestamp = new Date().toISOString();

    if (debugMode) {
      console.group(`🎤 [${timestamp}] startListening`);
      console.log("🔄 Initializing voice recognition session");
    }

    try {
      // Clear any previous states immediately for clean start
      setError("");
      setTranscribedText("");
      setUserStoppedRecording(false);

      if (debugMode) {
        console.log("🧹 Cleared previous states");
        console.log("🔐 Checking voice permissions...");
      } else {
        console.log("Checking voice permissions...");
      }

      // Ensure we have all required permissions before starting voice recognition
      const hasPermissions = await ensureVoicePermissions();

      if (!hasPermissions) {
        Alert.alert(
          "Permissions Required",
          "Voice ordering requires microphone and speech recognition permissions. Please enable them in your device settings.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Try Again",
              onPress: () => {
                // User can try again after granting permissions
                startListening();
              },
            },
          ]
        );
        setStatus("idle");
        return;
      }

      console.log("Starting voice recognition...");
      // Set status immediately for responsive UI
      setStatus("listening");

      // Safe to call the voice library now that we have permissions
      await Voice.start("en-US");
    } catch (e) {
      const error = e as Error;
      console.error("Voice recognition error:", error);

      // Always reset to idle immediately on error
      setStatus("idle");

      // Handle specific permission errors
      if (
        error.message.includes("permission") ||
        error.message.includes("denied") ||
        error.message.includes("authorize")
      ) {
        Alert.alert(
          "Permissions Required",
          "Voice ordering needs microphone and speech recognition permissions. Please enable them in your device settings and try again.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Try Again",
              onPress: () => startListening(),
            },
          ]
        );
      } else {
        setError(error.message);
        Alert.alert(
          "Voice Recognition Error",
          `Unable to start voice recognition: ${error.message}`,
          [{ text: "OK", style: "default" }]
        );
      }
    }
  };

  const stopListening = async () => {
    // Set status immediately for responsive UI
    setStatus("idle");

    try {
      await Voice.cancel();
      await Voice.stop();

      // Handle the final transcribed text after stopping
      if (transcribedText.trim()) {
        if (debugMode) {
          // In debug mode, just show the modal
          setUserStoppedRecording(true);
        } else {
          // In non-debug mode, process the order
          processOrderText(transcribedText);
        }
      }
    } catch (e) {
      const error = e as Error;
      console.error("Error stopping voice recognition:", error.message);
      setError(error.message);

      // Still handle text processing if we have text, even if stop failed
      if (transcribedText.trim()) {
        if (debugMode) {
          setUserStoppedRecording(true);
        } else {
          processOrderText(transcribedText);
        }
      }
    }
  };

  return {
    status,
    error,
    startListening,
    stopListening,
    transcribedText,
    speakText,
    isSpeaking,
    stopSpeaking,
    userStoppedRecording,
    setUserStoppedRecording,
    processOrderText,
  };
};
