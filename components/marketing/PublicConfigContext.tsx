"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { giftApi, type PublicConfigData } from "@/lib/api";

export type PublicConfigStatus = "loading" | "ready" | "error";

export interface PublicConfigContextValue {
  status: PublicConfigStatus;
  config: PublicConfigData | null;
  reload: () => void;
}

const PublicConfigContext = createContext<PublicConfigContextValue>({
  status: "loading",
  config: null,
  reload: () => {},
});

/**
 * Menyediakan konfigurasi layanan publik (harga paket, masa aktif, nomor WA admin)
 * dari satu panggilan `getPublicConfig` untuk komponen halaman publik.
 */
export function PublicConfigProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    status: PublicConfigStatus;
    config: PublicConfigData | null;
  }>({
    status: "loading",
    config: null,
  });

  const [reloadNonce, setReloadNonce] = useState(0);
  const inFlightRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    inFlightRef.current = true;

    async function loadPublicConfig() {
      try {
        const response = await giftApi.getPublicConfig();
        if (cancelled) {
          return;
        }
        if (response.ok) {
          setState({
            status: "ready",
            config: response.data,
          });
        } else {
          setState({
            status: "error",
            config: null,
          });
        }
      } catch {
        if (cancelled) {
          return;
        }
        setState({
          status: "error",
          config: null,
        });
      } finally {
        if (!cancelled) {
          inFlightRef.current = false;
        }
      }
    }

    void loadPublicConfig();

    return () => {
      cancelled = true;
      inFlightRef.current = false;
    };
  }, [reloadNonce]);

  const reload = useCallback(() => {
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    setState({
      status: "loading",
      config: null,
    });
    setReloadNonce((prev) => prev + 1);
  }, []);

  const value = useMemo<PublicConfigContextValue>(
    () => ({
      status: state.status,
      config: state.config,
      reload,
    }),
    [state.status, state.config, reload],
  );

  return (
    <PublicConfigContext.Provider value={value}>
      {children}
    </PublicConfigContext.Provider>
  );
}

/**
 * Mengambil status dan data konfigurasi publik terdekat dari `PublicConfigProvider`.
 */
export function usePublicConfig(): PublicConfigContextValue {
  return useContext(PublicConfigContext);
}
