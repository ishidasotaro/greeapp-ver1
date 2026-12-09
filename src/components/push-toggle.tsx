"use client";

import { useEffect, useState } from "react";
import { deletePushSubscription, savePushSubscription } from "@/app/(app)/mypage/actions";

type State = "loading" | "unsupported" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    (async () => {
      if (!vapidKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setState("denied");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, [vapidKey]);

  async function enable() {
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey!),
      });
      const res = await savePushSubscription(sub.toJSON(), navigator.userAgent);
      if (res.error) throw new Error(res.error);
      setState("on");
    } catch (e) {
      setError(`通知を有効にできませんでした: ${(e as Error).message}`);
    }
  }

  async function disable() {
    setError(null);
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await deletePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
  }

  return (
    <div>
      {state === "loading" && <p className="text-sm text-stone-500">確認中…</p>}
      {state === "unsupported" && (
        <p className="text-sm text-stone-600">
          この端末・ブラウザでは通知を利用できません。iPhone の場合は、先にホーム画面に追加してからアプリを開いてください。
        </p>
      )}
      {state === "denied" && (
        <p className="text-sm text-stone-600">通知がブロックされています。端末の設定からこのアプリの通知を許可してください。</p>
      )}
      {state === "off" && (
        <button type="button" onClick={enable} className="btn-primary w-full">🔔 この端末で通知を受け取る</button>
      )}
      {state === "on" && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-emerald-700">✅ この端末で通知を受け取ります</p>
          <button type="button" onClick={disable} className="btn-secondary py-1 text-sm">停止</button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
    </div>
  );
}
