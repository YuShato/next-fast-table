"use client";

import { useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";

interface SeedStatus {
  seeding: boolean;
  loaded?: number;
  total?: number;
}

let running = false;

export default function SeedNotification() {
  const prevRef = useRef<number | null>(null);

  const fetchStatus = useCallback(async () => {
    if (running) return;
    running = true;

    try {
      const res = await fetch("/api/seed-status", {
        cache: "no-store",
      });
      const data: SeedStatus = await res.json();

      if (!data.loaded || !data.total) {
        running = false;
        return;
      }

      if (!data.seeding) {
        toast.success(
          `✅ База обновлена: загружено ${data.loaded} из ${data.total} записей`,
          {
            id: "seed-status",
            duration: 5000,
          }
        );
        running = false;
        return;
      }

      const percent = Math.round((data.loaded / data.total) * 100);
      if (prevRef.current !== data.loaded) {
        prevRef.current = data.loaded;
        toast.loading(
          `⏳ Обновление базы: ${data.loaded} из ${data.total} (${percent}%)`,
          {
            id: "seed-status",
            duration: Infinity,
          }
        );
      }
    } catch {
      // Ignore
    } finally {
      running = false;
    }
  }, []);

  useEffect(() => {
    // Защита от SSR + hydration дублирования
    if ((globalThis as any).__seedNotified) return;
    (globalThis as any).__seedNotified = true;

    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return null;
}
