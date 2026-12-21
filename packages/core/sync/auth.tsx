// Opt-in identity. user===null && !loading means signed out; the whole app
// works in that state. `loading` is true until the first answer.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";

import { backend } from "./backend";
import type { AccountUser } from "./backend";

interface AccountState {
  user: AccountUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

const AccountContext = createContext<AccountState>({
  loading: true,
  refresh: async () => {},
  user: null,
});

export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    let next: AccountUser | null = null;
    try {
      next = await backend.currentUser();
    } catch {
      /* server out of reach: the app works signed out */
    }
    setUser(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ loading, refresh, user }),
    [loading, refresh, user]
  );

  return (
    <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
  );
}

export function useAccount(): AccountState {
  return useContext(AccountContext);
}
