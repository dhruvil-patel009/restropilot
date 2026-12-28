import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const appEnv = process.env.EXPO_PUBLIC_APP_ENV || 'production';

  return {
    ...config,
    name: 'RestroPilot',
    slug: 'restropilot',
    version: '1.0.0',
    orientation: 'default',
    scheme: 'restropilot',
    userInterfaceStyle: 'automatic',
    icon: './assets/icon.png',
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#090E1A',
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.restropilot.app',
    },
    android: {
      package: 'com.restropilot.app',
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#090E1A',
      },
      permissions: [
        'android.permission.INTERNET',
        'android.permission.CAMERA',
        'android.permission.USE_BIOMETRIC',
        'android.permission.POST_NOTIFICATIONS',
      ],
      blockedPermissions: [
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.READ_CONTACTS',
        'android.permission.RECORD_AUDIO',
      ],
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      [
        'expo-notifications',
        {
          icon: './assets/notification-icon.png',
          color: '#8B5CF6',
          defaultChannel: 'restropilot-orders',
        },
      ],
      [
        'expo-camera',
        {
          cameraPermission: 'RestroPilot uses the camera only when you open the QR scanner for table and receipt codes.',
        },
      ],
      [
        'expo-local-authentication',
        {
          faceIDPermission: 'Allow RestroPilot to unlock the app using biometric authentication.',
        },
      ],
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 180,
          resizeMode: 'contain',
          backgroundColor: '#090E1A',
        },
      ],
    ],
    experiments: {
      typedRoutes: false,
    },
    extra: {
      appEnv,
      creator: 'Dhruvil Patel',
      tagline: 'The Future of Restaurant Management',
    },
  };
};
