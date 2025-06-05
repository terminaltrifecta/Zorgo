import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Platform, KeyboardAvoidingView } from 'react-native';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { loginWithGoogle } from '../redux/slices/sessionSlice';
import { SafeAreaView } from 'react-native-safe-area-context';

// import ZorgoLogo from '../../assets/images/zorgo-logo.png'; // Example path for logo

const LoginPage = () => {
  const dispatch = useAppDispatch();
  const { loginStatus } = useAppSelector((state) => state.session);

  const handleLogin = async () => {
    try {
      await dispatch(loginWithGoogle()).unwrap();
    } catch (error) {
      console.error('Kiosk: Login failed:', error);
    }
  };

  if (loginStatus === 'pending') {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-neutral-100">
        <ActivityIndicator size="large" className="text-purple-600" />
        <Text className="mt-3 text-lg font-semibold text-neutral-700">Signing In...</Text>
      </SafeAreaView>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View className="flex-1 bg-purple-600 justify-center items-center p-4 gap-y-12">
        {/* <Image source={ZorgoLogo} className="w-40 h-40 mb-10" resizeMode="contain" /> */}
        <View className="items-center">
          <Text className="text-7xl font-bold tracking-wide text-white">
            Zorgo
          </Text>
          <Text className="text-3xl text-purple-200">
            Kiosk Portal
          </Text>
        </View>

        <Text className="text-xl text-center text-purple-100 mb-10">
          Welcome! Please sign in with your Google account to access the kiosk.
        </Text>

        <TouchableOpacity
          onPress={handleLogin}
          disabled={loginStatus === 'pending'}
          className="w-72 py-4 bg-black rounded-lg shadow-lg active:bg-neutral-800"
        >
          <Text className="text-center text-lg text-white font-semibold">
            Sign In with Google
          </Text>
        </TouchableOpacity>

        {loginStatus === 'failed' && (
          <View className="absolute bottom-10 bg-red-100 p-3 rounded-lg w-full max-w-xs mx-auto">
            <Text className="text-red-700 text-center font-medium">
              Login failed. Please check your connection and try again.
            </Text>
          </View>
        )}

        <Text className="text-xs text-purple-300 mt-auto text-center w-full">
          Ensure you are using the correct Google account associated with your Zorgo franchise.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
};

export default LoginPage; 