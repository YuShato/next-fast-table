"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";

interface SeedStatus {
  seeding: boolean;
  loaded?: number;
  total?: number;
}

export default function SeedNotification() {
  const [status, setStatus] = useState<SeedStatus | null>(null);
  const [prevLoaded, setPrevLoaded] = useState<number | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/seed-status", {
        cache: "no-store",
      });
      const data = await res.json();
      setStatus(data);

      if (data.seeding && data.loaded !== prevLoaded) {
        setPrevLoaded(data.loaded ?? null);
        const loaded = data.loaded ?? 0;
        const total = data.total ?? 0;
        const percent = total > 0 ? Math.round((loaded / total) * 100) : 0;

        toast.loading(
          `⏳ Ведётся обновление базы. Загружено ${loaded} из ${total} записей (${percent}%)`,
          {
            id: "seed-updates",
            duration: Infinity,
            description: `Обновление данных...`,
          }
        );
      }

      if (!data.seeding && prevLoaded !== null) {
        toast.dismiss("seed-updates");
        setPrevLoaded(null);
      }
    } catch {
      // Ignore errors
    }
  }, [prevLoaded]);

  useEffect(() => {
    fetchStatus();

    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return null;
}
