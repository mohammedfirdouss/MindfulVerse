import { backend } from "./backend";

/** Asks the server to delete this account, and with it everything synced to it.
 *  The server refuses when someone else is
 *  signed in by now. Returns false when it couldn't. */
export async function deleteAccount(userId: string): Promise<boolean> {
  try {
    const { error } = await backend.invoke("delete-account", { userId });
    return !error;
  } catch {
    return false;
  }
}
