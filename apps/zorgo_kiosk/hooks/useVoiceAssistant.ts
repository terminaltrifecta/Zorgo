import { useState, useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import Voice, { SpeechResultsEvent, SpeechErrorEvent } from 'react-native-voice';
import * as Speech from 'expo-speech';
import axios from 'axios';

import { useAppDispatch, useAppSelector } from '../app/redux/store';
import { startItemCustomization } from '../app/redux/slices/salesSlice';
import { RootState } from '../app/redux/store';
import { MenuItemData } from '../app/interfaces';

const API_URL = 'http://localhost:3005/process-order';

export const useVoiceAssistant = () => {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<'idle' | 'listening' | 'processing'>('idle');
  const [error, setError] = useState('');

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
      setStatus('idle');
      return;
    }

    setStatus('processing');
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
        dispatch(startItemCustomization({ menuItem: firstItem, mode: 'add' }));
      }
    } catch (err) {
      console.error('Error processing order:', err);
      speak("I had trouble with that request. Please try again.");
    } finally {
      setStatus('idle');
    }
  };

  const onSpeechResults = (e: SpeechResultsEvent) => {
    const text = e.value?.[0] || '';
    if (text) {
      processOrderText(text);
    }
  };

  const onSpeechError = (e: SpeechErrorEvent) => {
    setError(e.error?.message || 'Unknown speech error');
    setStatus('idle');
  };

  useEffect(() => {
    Voice.onSpeechResults = onSpeechResults;
    Voice.onSpeechError = onSpeechError;

    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
    };
  }, [userId, franchiseId]);

  const startListening = async () => {
    try {
      await Voice.start('en-US');
      setStatus('listening');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const stopListening = async () => {
    try {
      await Voice.stop();
      setStatus('idle');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return { status, error, startListening, stopListening };
}; 