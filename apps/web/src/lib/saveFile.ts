/** Hand a file to the user: the share sheet on phones (where a blob link can
 *  strand an installed app), a normal download everywhere else. */
export async function saveFile(
  data: BlobPart,
  filename: string,
  type: string
): Promise<void> {
  const file = new File([data], filename, { type });
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  if (coarse && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if ((error as DOMException).name === "AbortError") {
        return;
      }
      // Fall through to a download if sharing itself failed.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  // Revoking immediately can cancel the download in Safari and Firefox.
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
