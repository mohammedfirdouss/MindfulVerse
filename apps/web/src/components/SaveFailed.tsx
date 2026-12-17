/** Said when the device refuses a save: its storage is full or blocked. */
export default function SaveFailed() {
  return (
    <p className="soft" role="alert" style={{ margin: 0 }}>
      That reflection couldn’t be kept on this device. Your words are still
      here. Try again.
    </p>
  );
}
