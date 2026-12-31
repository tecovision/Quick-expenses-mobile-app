import * as Haptics from 'expo-haptics';

// Thin wrappers so call sites are one-liners and never crash if haptics
// are unavailable on a given device (the underlying calls already resolve
// to a no-op there, but this also keeps every call site swallow-safe).
export function tapLight() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function tapSuccess() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function tapWarning() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
