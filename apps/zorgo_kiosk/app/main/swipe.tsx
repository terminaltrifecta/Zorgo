"use client";

import React from 'react';
import { 
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import TinderSwipe from '../components/TinderSwipe';
import { useAppDispatch } from '../redux/store';
import { setCustomerInfo } from '../redux/slices/salesSlice';

export default function SwipeScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { phoneNumber, franchiseId } = useLocalSearchParams<{ 
    phoneNumber: string;
    franchiseId: string;
  }>();

  const handleSwipeComplete = () => {
    console.log('Swipe complete! Setting customer info and navigating back to kiosk...');
    
    // Ensure customer info is set in Redux with phone number and ML user ID
    if (phoneNumber) {
      dispatch(setCustomerInfo({
        phone_number: phoneNumber,
        first_name: 'Customer',
        last_name: '',
        ml_user_id: phoneNumber, // Use phone as ML user identifier
      }));
    }
    
    console.log('✅ Customer info set, navigating to kiosk with recommendations...');
    router.back();
  };

  const handleSkip = () => {
    console.log('User skipped tinder swipe');
    
    // Still set customer info even if skipped
    if (phoneNumber) {
      dispatch(setCustomerInfo({
        phone_number: phoneNumber,
        first_name: 'Customer',
        last_name: '',
        ml_user_id: phoneNumber,
      }));
    }
    
    router.back();
  };

  if (!phoneNumber || !franchiseId) {
    console.error('Missing required params:', { phoneNumber, franchiseId });
    router.back();
    return null;
  }

  return (
    <SafeAreaView className="flex-1 bg-purple-50">
      <StatusBar barStyle="light-content" backgroundColor="#9333EA" />
      <TinderSwipe
        phoneNumber={phoneNumber}
        franchiseId={parseInt(franchiseId)}
        onSwipeComplete={handleSwipeComplete}
        onSkip={handleSkip}
      />
    </SafeAreaView>
  );
}