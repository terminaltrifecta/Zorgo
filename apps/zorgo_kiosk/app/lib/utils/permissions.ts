import { Platform } from 'react-native';
import {
  PERMISSIONS,
  RESULTS,
  check,
  request,
  requestMultiple,
  checkMultiple,
  Permission,
  PermissionStatus,
} from 'react-native-permissions';

export type AppPermissionType = 'location' | 'microphone' | 'speechRecognition';
export type AppPermissionStatus = 'granted' | 'denied' | 'blocked' | 'unavailable' | 'limited';

export interface PermissionResult {
  status: AppPermissionStatus;
  canRequest: boolean;
  message?: string;
}

export interface AllPermissionsResult {
  location: PermissionResult;
  microphone: PermissionResult;
  speechRecognition: PermissionResult;
  allGranted: boolean;
}

// Map our app permission types to react-native-permissions
const getPermissionForPlatform = (type: AppPermissionType): Permission | null => {
  switch (type) {
    case 'location':
      return Platform.OS === 'ios' 
        ? PERMISSIONS.IOS.LOCATION_WHEN_IN_USE 
        : PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
    case 'microphone':
      return Platform.OS === 'ios' 
        ? PERMISSIONS.IOS.MICROPHONE 
        : PERMISSIONS.ANDROID.RECORD_AUDIO;
    case 'speechRecognition':
      return Platform.OS === 'ios' 
        ? PERMISSIONS.IOS.SPEECH_RECOGNITION 
        : null; // Android doesn't require separate speech recognition permission
    default:
      return null;
  }
};

// Convert react-native-permissions status to our app status
const convertPermissionStatus = (status: PermissionStatus): AppPermissionStatus => {
  switch (status) {
    case RESULTS.GRANTED:
      return 'granted';
    case RESULTS.DENIED:
      return 'denied';
    case RESULTS.BLOCKED:
      return 'blocked';
    case RESULTS.UNAVAILABLE:
      return 'unavailable';
    case RESULTS.LIMITED:
      return 'limited';
    default:
      return 'denied';
  }
};

// Get user-friendly permission messages
const getPermissionMessage = (type: AppPermissionType, status: AppPermissionStatus): string => {
  const typeMessages = {
    location: {
      denied: 'Location access is needed to discover Bluetooth payment readers.',
      blocked: 'Location access was permanently denied. Please enable it in Settings to use payment features.',
      unavailable: 'Location services are not available on this device.',
    },
    microphone: {
      denied: 'Microphone access is needed for voice features.',
      blocked: 'Microphone access was permanently denied. Please enable it in Settings to use voice features.',
      unavailable: 'Microphone is not available on this device.',
    },
    speechRecognition: {
      denied: 'Speech recognition access is needed for voice commands.',
      blocked: 'Speech recognition was permanently denied. Please enable it in Settings to use voice features.',
      unavailable: 'Speech recognition is not available on this device.',
    },
  };

  return typeMessages[type][status] || 'Permission required for this feature.';
};

/**
 * Check a single permission status
 */
export const checkPermission = async (type: AppPermissionType): Promise<PermissionResult> => {
  try {
    const permission = getPermissionForPlatform(type);
    
    if (!permission) {
      // For permissions not required on this platform (e.g., speech recognition on Android)
      return {
        status: 'granted',
        canRequest: false,
      };
    }

    const status = await check(permission);
    const convertedStatus = convertPermissionStatus(status);
    
    return {
      status: convertedStatus,
      canRequest: convertedStatus === 'denied',
      message: convertedStatus !== 'granted' ? getPermissionMessage(type, convertedStatus) : undefined,
    };
  } catch (error) {
    console.error(`[PERMISSIONS] Error checking ${type} permission:`, error);
    return {
      status: 'unavailable',
      canRequest: false,
      message: 'Unable to check permission status.',
    };
  }
};

/**
 * Request a single permission
 */
export const requestPermission = async (type: AppPermissionType): Promise<PermissionResult> => {
  try {
    const permission = getPermissionForPlatform(type);
    
    if (!permission) {
      return {
        status: 'granted',
        canRequest: false,
      };
    }

    const status = await request(permission);
    const convertedStatus = convertPermissionStatus(status);
    
    return {
      status: convertedStatus,
      canRequest: convertedStatus === 'denied',
      message: convertedStatus !== 'granted' ? getPermissionMessage(type, convertedStatus) : undefined,
    };
  } catch (error) {
    console.error(`[PERMISSIONS] Error requesting ${type} permission:`, error);
    return {
      status: 'unavailable',
      canRequest: false,
      message: 'Unable to request permission.',
    };
  }
};

/**
 * Check multiple permissions at once
 */
export const checkMultiplePermissions = async (types: AppPermissionType[]): Promise<Record<AppPermissionType, PermissionResult>> => {
  const results: Record<AppPermissionType, PermissionResult> = {} as any;
  
  for (const type of types) {
    results[type] = await checkPermission(type);
  }
  
  return results;
};

/**
 * Request multiple permissions at once
 */
export const requestMultiplePermissions = async (types: AppPermissionType[]): Promise<Record<AppPermissionType, PermissionResult>> => {
  const results: Record<AppPermissionType, PermissionResult> = {} as any;
  
  // Filter out permissions not needed on this platform
  const permissionsToRequest = types
    .map(type => ({ type, permission: getPermissionForPlatform(type) }))
    .filter(({ permission }) => permission !== null);

  if (permissionsToRequest.length === 0) {
    // All permissions are granted by default on this platform
    for (const type of types) {
      results[type] = { status: 'granted', canRequest: false };
    }
    return results;
  }

  try {
    const permissionMap = Object.fromEntries(
      permissionsToRequest.map(({ type, permission }) => [permission!, type])
    );

    const statuses = await requestMultiple(
      permissionsToRequest.map(({ permission }) => permission!)
    );

    for (const [permission, status] of Object.entries(statuses)) {
      const type = permissionMap[permission];
      const convertedStatus = convertPermissionStatus(status as PermissionStatus);
      
      results[type] = {
        status: convertedStatus,
        canRequest: convertedStatus === 'denied',
        message: convertedStatus !== 'granted' ? getPermissionMessage(type, convertedStatus) : undefined,
      };
    }

    // Handle permissions not needed on this platform
    for (const type of types) {
      if (!results[type]) {
        results[type] = { status: 'granted', canRequest: false };
      }
    }

    return results;
  } catch (error) {
    console.error('[PERMISSIONS] Error requesting multiple permissions:', error);
    
    // Fallback to individual requests
    for (const type of types) {
      if (!results[type]) {
        results[type] = await requestPermission(type);
      }
    }
    
    return results;
  }
};

/**
 * Check all app permissions (convenience method)
 */
export const checkAllPermissions = async (): Promise<AllPermissionsResult> => {
  const results = await checkMultiplePermissions(['location', 'microphone', 'speechRecognition']);
  
  return {
    ...results,
    allGranted: Object.values(results).every(result => result.status === 'granted'),
  };
};

/**
 * Check permissions required for payment operations (location for Bluetooth scanning)
 */
export const checkPaymentPermissions = async (): Promise<{ location: PermissionResult; canProceed: boolean }> => {
  const locationResult = await checkPermission('location');
  
  return {
    location: locationResult,
    canProceed: locationResult.status === 'granted',
  };
};

/**
 * Request permissions required for payment operations
 */
export const requestPaymentPermissions = async (): Promise<{ location: PermissionResult; canProceed: boolean }> => {
  const locationResult = await requestPermission('location');
  
  return {
    location: locationResult,
    canProceed: locationResult.status === 'granted',
  };
};