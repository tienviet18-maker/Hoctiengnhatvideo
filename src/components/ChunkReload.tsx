"use client";

import { useEffect } from "react";
import { reloadOnceForChunkError } from "../lib/chunk-reload";

/** Bắt ChunkLoadError ngoài error boundary (prefetch, import động) và tải lại trang một lần. */
export default function ChunkReload() {
  useEffect(() => {
    const onError = (ev: ErrorEvent) => void reloadOnceForChunkError(ev.error ?? ev.message);
    const onRejection = (ev: PromiseRejectionEvent) => void reloadOnceForChunkError(ev.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
