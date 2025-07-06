import { useState, useEffect, useRef } from "react";
import { Alert, Platform } from "react-native";
import * as Speech from "expo-speech";
import axios from "axios";
import { request, check, PERMISSIONS, RESULTS } from 'react-native-permissions';

import { useAppDispatch, useAppSelector } from "../app/redux/store";
import { startItemCustomization } from "../app/redux/slices/salesSlice";
import { RootState } from "../app/redux/store";
import { MenuItemData } from "../app/interfaces";
import Voice, {
  SpeechErrorEvent,
  SpeechResultsEvent,
} from "@react-native-community/voice";

const API_URL = "http://localhost:3005/process-order";

export const useVoiceAssistant = () => {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<"idle" | "listening" | "processing">(
    "idle"
  );
  const [error, setError] = useState("");

  const { userId, franchiseId } = useAppSelector((state: RootState) => ({
    userId: state.session.currentSession?.user.id,
    franchiseId: state.restaurant.SelectedLocation?.location_id,
  }));

  const speak = (text: string) => {
    Speech.speak(text, { rate: 1.0 });
  };

  const processOrderText = async (text: string) => {
    if (!userId || !franchiseId) {
      speak("I'm sorry, please log in and select a location first.");
      setStatus("idle");
      return;
    }

    setStatus("processing");
    try {
      const { data } = await axios.post(API_URL, {
        transcribedText: text,
        userId: userId,
        franchiseId: franchiseId,
      });

      if (data.responseText) {
        speak(data.responseText);
      }

      if (data.cartItems && data.cartItems.length > 0) {
        const firstItem = data.cartItems[0] as MenuItemData;
        dispatch(startItemCustomization({ menuItem: firstItem, mode: "add" }));
      }
    } catch (err) {
      console.error("Error processing order:", err);

      // Provide more specific error feedback
      if (axios.isAxiosError(err)) {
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
        speak("I had trouble with that request. Please try again.");
      }
    } finally {
      setStatus("idle");
    }
  };

  const onSpeechResults = (e: SpeechResultsEvent) => {
    const text = e.value?.[0] || "";
    if (text) {
      processOrderText(text);
    }
  };

  const onSpeechError = (e: SpeechErrorEvent) => {
    const errorMessage = e.error?.message || "Unknown speech error";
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
  };

  useEffect(() => {
    Voice.onSpeechResults = onSpeechResults;
    Voice.onSpeechError = onSpeechError;

    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
    };
  }, [userId, franchiseId]);

  const ensureVoicePermissions = async (): Promise<boolean> => {
    if (Platform.OS === 'ios') {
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

        const hasPermissions = micStatus === RESULTS.GRANTED && speechStatus === RESULTS.GRANTED;
        
        if (!hasPermissions) {
          console.log('Voice permissions denied:', { micStatus, speechStatus });
        }

        return hasPermissions;
      } catch (error) {
        console.error('Error checking voice permissions:', error);
        return false;
      }
    } else if (Platform.OS === 'android') {
      try {
        // Check and request microphone permission for Android
        let micStatus = await check(PERMISSIONS.ANDROID.RECORD_AUDIO);
        if (micStatus !== RESULTS.GRANTED) {
          micStatus = await request(PERMISSIONS.ANDROID.RECORD_AUDIO);
        }
        return micStatus === RESULTS.GRANTED;
      } catch (error) {
        console.error('Error checking Android microphone permission:', error);
        return false;
      }
    }
    
    return false;
  };

  const startListening = async () => {
    try {
      console.log("Checking voice permissions...");
      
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
        return;
      }

      console.log("Starting voice recognition...");
      // Safe to call the voice library now that we have permissions
      await Voice.start("en-US");
      setStatus("listening");
      setError("");
    } catch (e) {
      const error = e as Error;
      console.error("Voice recognition error:", error);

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
      setStatus("idle");
    }
  };

  const stopListening = async () => {
    try {
      await Voice.stop();
      setStatus("idle");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return { status, error, startListening, stopListening };
};
