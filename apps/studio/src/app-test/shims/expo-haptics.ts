export enum ImpactFeedbackStyle {
  Light = "light",
  Medium = "medium",
  Heavy = "heavy",
  Soft = "soft",
  Rigid = "rigid",
}
export enum NotificationFeedbackType {
  Success = "success",
  Warning = "warning",
  Error = "error",
}
/** A computer doesn't vibrate. */
export const impactAsync = (): Promise<void> => Promise.resolve();
export const notificationAsync = (): Promise<void> => Promise.resolve();
export const selectionAsync = (): Promise<void> => Promise.resolve();
