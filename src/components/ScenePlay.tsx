"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { fragmentRange, type Scene } from "../lib/learn";
import { pickText } from "../lib/i18n";
import { STORY_INDEX, VIDEO_INDEX } from "../lib/catalog.generated";
import { useLang } from "./LangProvider";

/** Thẻ ôn: "cảnh gốc" nơi gặp từ. Truyện phát đúng đoạn audio của câu; video mở đúng câu đó trên YouTube. */
export default function ScenePlay({ scene, word }: { scene: Scene; word: string }) {
  const { ui, lang } = useLang();
  const [video, setVideo] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const src = scene.kind === "story" ? STORY_INDEX.find((s) => s.id === scene.id) : VIDEO_INDEX.find((v) => v.id === scene.id);
  const title = src ? pickText(src.titles, lang) : "";

  useEffect(() => () => audioRef.current?.pause(), []);

  const play = () => {
    if (scene.kind === "video") {
      setVideo(true);
      return;
    }
    if (!scene.audio) return;
    const { src: file, start, end } = fragmentRange(scene.audio);
    audioRef.current?.pause();
    const a = new Audio(file);
    audioRef.current = a;
    a.currentTime = start;
    const stop = () => {
      if (end !== null && a.currentTime >= end) a.pause();
    };
    a.addEventListener("timeupdate", stop);
    a.addEventListener("loadedmetadata", () => {
      if (Math.abs(a.currentTime - start) > 0.3) a.currentTime = start;
    });
    void a.play().catch(() => {});
  };

  // Tô đậm từ đang ôn trong câu
  const marked = scene.f.map((seg) => ({ ...seg, hit: word.includes(seg.surface) || seg.surface.includes(word) }));

  return (
    <div style={{ marginTop: 12, borderRadius: 12, padding: "10px 12px", background: "linear-gradient(135deg,#FFF6DE,#FDECEC)", border: "1px solid #F2DFB5" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 800, color: "#9A5B00", letterSpacing: ".04em", textTransform: "uppercase" }}>🎬 {ui.learn.scene}</span>
        {title && (
          <Link href={scene.kind === "story" ? `/read/${scene.id}` : `/watch/${scene.id}`} style={{ marginLeft: "auto", fontSize: 11.5, color: "var(--muted)", textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "60%" }}>
            {title} ›
          </Link>
        )}
      </div>
      <div lang="ja" className="jp" style={{ fontSize: 16, lineHeight: 2, marginTop: 2 }}>
        {marked.map((seg, k) =>
          seg.reading ? (
            <ruby key={k} style={seg.hit ? { background: "rgba(245,197,66,.45)", borderRadius: 3 } : undefined}>
              {seg.surface}
              <rt>{seg.reading}</rt>
            </ruby>
          ) : (
            <span key={k}>{seg.surface}</span>
          ),
        )}
      </div>
      <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{pickText(scene.t, lang)}</div>
      {video && scene.yt ? (
        <div style={{ marginTop: 10, borderRadius: 10, overflow: "hidden", aspectRatio: "16/9", background: "#000" }}>
          <iframe
            title={title || "scene"}
            src={`https://www.youtube.com/embed/${scene.yt}?autoplay=1&playsinline=1&rel=0&cc_load_policy=0&start=${Math.floor(scene.s ?? 0)}&end=${Math.ceil((scene.e ?? 0) + 0.5)}`}
            allow="autoplay; encrypted-media"
            style={{ width: "100%", height: "100%", border: 0 }}
          />
        </div>
      ) : (
        <button type="button" className="link-btn" style={{ marginTop: 6, fontSize: 13, fontWeight: 700 }} onClick={play}>
          ▶ {ui.learn.playScene}
        </button>
      )}
    </div>
  );
}
