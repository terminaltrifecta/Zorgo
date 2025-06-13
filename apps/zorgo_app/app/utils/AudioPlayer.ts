import { Audio } from 'expo-av';

let orderSound: Audio.Sound | null = null;

// Initialize the sound
const initializeSound = async () => {
  try {
    if (!orderSound) {
      const { sound } = await Audio.Sound.createAsync(
        require('../../assets/sounds/ding.mp3'),
        { shouldPlay: false }
      );
      orderSound = sound;
    }
  } catch (error) {
    console.error('Failed to load sound', error);
  }
};

// Initialize sound when module loads
initializeSound();

export const playOrderNotification = async () => {
  try {
    if (!orderSound) {
      await initializeSound();
    }
    
    if (orderSound) {
      await orderSound.replayAsync();
    }
  } catch (error) {
    console.error('Sound playback failed', error);
  }
};

// Cleanup function to unload sound
export const cleanupSound = async () => {
  if (orderSound) {
    await orderSound.unloadAsync();
    orderSound = null;
  }
};
