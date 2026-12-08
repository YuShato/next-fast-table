"use client";

import { useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";

interface SeedStatus {
  seeding: boolean;
  loaded?: number;
  total?: number;
  updatedAt?: string;
}

export default function SeedNotification() {
  const prevRef = useRef<number | null>(null);
  const lastSeedingRef = useRef<boolean | null>(null);
  const notifiedRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/seed-status", {
        cache: "no-store",
      });
      const data: SeedStatus = await res.json();

      if (!data.loaded || !data.total) {
        return;
      }

      const isSeeding = data.seeding;

      // Если статус изменился с seeding на !seeding — показываем уведомление
      if (lastSeedingRef.current === true && !isSeeding && !notifiedRef.current) {
        notifiedRef.current = true;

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
            duration: 5000,
            classNames: {
              toast: "seed-toast",
            },
          }
        );
      }

      // Прогресс обновления
      if (isSeeding) {
        const percent = Math.round((data.loaded / data.total) * 100);
        if (prevRef.current !== data.loaded) {
          prevRef.current = data.loaded;
          toast.loading(
            `⏳ Обновление базы: ${data.loaded} из ${data.total} (${percent}%)`,
            {
              id: "seed-progress",
              duration: 10000,
            }
          );
        }
      } else {
        // Убираем loading после завершения
        toast.dismiss("seed-progress");
      }

      lastSeedingRef.current = isSeeding;
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return null;
}
