import { Text } from "./Text";

/** Said when the phone refuses a save, such as when its storage is full. */
export function SaveFailed() {
  return (
    <Text variant="soft" accessibilityLiveRegion="assertive">
      That reflection couldn’t be kept on this device. Your words are still
      here. Try again.
    </Text>
  );
}
