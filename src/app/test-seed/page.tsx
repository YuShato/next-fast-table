"use client";

import TestSeedNotification from "../components/TestSeedNotification";
import { Toaster } from "sonner";

export default function TestPage() {
  return (
    <div style={{ padding: 40 }}>
      <h1>Тест уведомления о seed</h1>
      <p>Уведомление появится через ~10 секунд (5 циклов по 2 сек)</p>
      <TestSeedNotification />
      <Toaster position="top-right" richColors closeButton />
    </div>
  );
}
