import * as LocalAuthentication from 'expo-local-authentication';

export interface BiometricStatus {
  supported: boolean;
  enrolled: boolean;
}

export async function getBiometricStatus(): Promise<BiometricStatus> {
  try {
    const supported = await LocalAuthentication.hasHardwareAsync();
    const enrolled = supported ? await LocalAuthentication.isEnrolledAsync() : false;
    return { supported, enrolled };
  } catch {
    return { supported: false, enrolled: false };
  }
}

export async function authenticateWithBiometrics(promptMessage = 'Unlock RestroPilot'): Promise<boolean> {
  try {
    const status = await getBiometricStatus();
    if (!status.supported || !status.enrolled) {
      return false;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      fallbackLabel: 'Use Passcode',
      cancelLabel: 'Cancel',
    });
    return result.success;
  } catch {
    return false;
  }
}
