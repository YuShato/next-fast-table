"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { toast } from "sonner";

interface SeedStatus {
  seeding: boolean;
  loaded?: number;
  total?: number;
  updatedAt?: string;
}

export default function SeedNotification() {
  const prevRef = useRef<number | null>(null);
  const [showing, setShowing] = useState(false);
  const showingRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    if (showingRef.current) return;
    showingRef.current = true;

    try {
      const res = await fetch("/api/seed-status", {
        cache: "no-store",
      });
      const data: SeedStatus = await res.json();

      if (!data.loaded || !data.total) {
        showingRef.current = false;
        return;
      }

      if (!data.seeding) {
        if (showing) {
          showingRef.current = false;
          return;
        }

        const loaded = data.loaded;
        const total = data.total;
        const updatedAt = data.updatedAt;

        let dateStr = "";
        if (updatedAt) {
          const d = new Date(updatedAt);
          dateStr = d.toLocaleDateString("ru-RU", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });
        }

        toast.success(
          dateStr
            ? `Новые данные были добавлены ${dateStr}`
            : `База обновлена: загружено ${loaded} из ${total} записей`,
          {
            id: "seed-complete",
            duration: 20000,
          }
        );

        setShowing(true);
        return;
      }

      const percent = Math.round((data.loaded / data.total) * 100);
      if (prevRef.current !== data.loaded) {
        prevRef.current = data.loaded;
        toast.loading(
          `⏳ Обновление базы: ${data.loaded} из ${data.total} (${percent}%)`,
          {
            id: "seed-progress",
            duration: Infinity,
          }
        );
      }
    } catch {
      // Ignore
    } finally {
      showingRef.current = false;
    }
  }, [showing]);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return null;
}
