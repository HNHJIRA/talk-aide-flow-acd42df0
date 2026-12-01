import { useCallback, useEffect, useRef, useState } from "react";
import { beginSessionUsage, syncSessionUsage } from "@/lib/billing.functions";
import type { UsageResult } from "@/lib/billing.types";

export function useSessionUsage(sessionId: string, onExhausted: () => void) {
  const [usage, setUsage] = useState<UsageResult | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);
  const syncingRef = useRef(false);
  const exhaustedRef = useRef(false);
  const onExhaustedRef = useRef(onExhausted);
  onExhaustedRef.current = onExhausted;

  const apply = useCallback((result: UsageResult) => {
    setUsage(result);
    setRemainingSeconds(result.remainingSeconds);
    if (result.exhausted && !exhaustedRef.current) {
      exhaustedRef.current = true;
      onExhaustedRef.current();
    }
  }, []);

  const begin = useCallback(async () => {
    if (startedRef.current) return true;
    setBusy(true);
    setError(null);
    try {
      const result = await beginSessionUsage({ data: { sessionId } });
      startedRef.current = true;
      apply(result);
      return result.allowed && result.remainingSeconds > 0;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Your usage allowance could not be checked.";
      setError(message);
      return false;
    } finally {
      setBusy(false);
    }
  }, [apply, sessionId]);

  const sync = useCallback(async (end = false) => {
    if (!startedRef.current || syncingRef.current || exhaustedRef.current) return null;
    syncingRef.current = true;
    try {
      const result = await syncSessionUsage({ data: { sessionId, end } });
      apply(result);
      return result;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Usage could not be updated.");
      return null;
    } finally {
      syncingRef.current = false;
    }
  }, [apply, sessionId]);

  useEffect(() => {
    if (!startedRef.current) return;
    const timer = window.setInterval(() => void sync(false), 15_000);
    return () => window.clearInterval(timer);
  }, [sync, usage?.allowed]);

  useEffect(() => {
    if (!usage?.allowed || usage.remainingSeconds >= 2147483647) return;
    const timer = window.setInterval(() => setRemainingSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [usage?.allowed, usage?.remainingSeconds]);

  return { usage, remainingSeconds, busy, error, begin, sync, started: startedRef.current };
}
