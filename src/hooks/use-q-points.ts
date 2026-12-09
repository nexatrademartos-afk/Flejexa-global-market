import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchQPointsData, type QPointsData } from "@/lib/q-points";

export type QPointsState = {
  loading: boolean;
  refreshing: boolean;
  signedOut: boolean;
  error: string | null;
  data: QPointsData | null;
  refresh: () => void;
};

/** Loads the signed-in customer's Q Points v2 summary, history and legacy rewards. */
export function useQPoints(): QPointsState {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<QPointsData | null>(null);
  const mounted = useRef(true);
  const hasLoaded = useRef(false);

  const load = useCallback(async () => {
    if (hasLoaded.current) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) {
        if (mounted.current) {
          setSignedOut(true);
          setData(null);
        }
        return;
      }
      const result = await fetchQPointsData(auth.user.id);
      if (!mounted.current) return;
      setSignedOut(false);
      setData(result);
      hasLoaded.current = true;
    } catch (err) {
      if (mounted.current) {
        setError(
          err instanceof Error && err.message ? err.message : "We couldn't load your Q Points.",
        );
      }
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  return { loading, refreshing, signedOut, error, data, refresh: () => void load() };
}
