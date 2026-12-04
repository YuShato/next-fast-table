"use client";

import { useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";

interface SeedStatus {
  seeding: boolean;
  loaded?: number;
  total?: number;
}

export default function SeedNotification() {
  const prevRef = useRef<number | null>(null);
  const mountedRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/seed-status", {
        cache: "no-store",
      });
      const data: SeedStatus = await res.json();

      if (!data.loaded || !data.total) return;

      // Если уже завершён — показываем success один раз
      if (!data.seeding) {
        toast.dismiss("seed-status");
        toast.success(
          `✅ База обновлена: загружено ${data.loaded} из ${data.total} записей`,
          {
            id: "seed-status",
            duration: 5000,
          }
        );
        return;
      }

      // Seed идёт — обновляем loading один раз
      if (prevRef.current === null) {
        prevRef.current = data.loaded;
        const percent = Math.round((data.loaded / data.total) * 100);
        toast.loading(
          `⏳ Обновление базы: ${data.loaded} из ${data.total} (${percent}%)`,
          {
            id: "seed-status",
            duration: Infinity,
          }
        );
      } else if (prevRef.current !== data.loaded) {
        prevRef.current = data.loaded;
        const percent = Math.round((data.loaded / data.total) * 100);
        // Удаляем старый и создаём новый с тем же id
        toast.dismiss("seed-status");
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
    }
  }, []);

  useEffect(() => {
    // Защита от дублирования в Strict Mode
    if (mountedRef.current) return;
    mountedRef.current = true;

    fetchStatus();

    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return null;
}
