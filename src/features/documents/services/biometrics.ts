import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

export interface LockCapability {
  /** A biometry or at least a device passcode is set: the lock can be used. */
  available: boolean;
  /** "Face ID", "Touch ID", "ton empreinte"… for the button and the settings. */
  label: string;
}

export async function lockCapability(): Promise<LockCapability> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) return { available: false, label: '' };
    if (level === LocalAuthentication.SecurityLevel.SECRET) return { available: true, label: 'ton code' };
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    if (Platform.OS === 'ios') return { available: true, label: face ? 'Face ID' : 'Touch ID' };
    return { available: true, label: face ? 'la reconnaissance faciale' : 'ton empreinte' };
  } catch {
    return { available: false, label: '' };
  }
}

/** Biometry, falling back on the phone's code (never a StudaFly password). */
export async function authenticate(promptMessage: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Annuler',
    fallbackLabel: 'Utiliser le code',
    disableDeviceFallback: false,
  });
  return result.success;
}
