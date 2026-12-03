"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "../components/LangProvider";
import StoryCover, { coverFor } from "../components/StoryCover";
import { LISTED_STORIES, STORY_INDEX, VIDEO_INDEX } from "../lib/catalog.generated";
import { pickText } from "../lib/i18n";
import { SERIES, seriesOf } from "../lib/series";
import { recommendFirst } from "../lib/shelves";
import HeaderAccount from "../components/HeaderAccount";
import InstallApp from "../components/InstallApp";
import HeaderLanguage from "../components/LanguagePicker";
import {
  ACTIVITY_KEY,
  DECK_KEY,
  PROGRESS_KEY,
  getStreak,
  useLocalJson,
  type DayActivity,
  type DeckCard,
  type Progress,
} from "../lib/store";

const EMPTY_PROGRESS: Record<string, Progress> = {};
const EMPTY_DECK: DeckCard[] = [];
const EMPTY_ACTIVITY: Record<string, DayActivity> = {};

/** Màu bìa nhỏ ổn định theo id (bìa chữ kiểu bunko, chưa có ảnh). */
const COVER_TONES = [
  ["#F3D9B5", "#5A2D0C"],
  ["#20262E", "#F5C542"],
  ["#3B3A4A", "#E8E2F2"],
  ["#DCE6F2", "#1F3864"],
  ["#EFE6D2", "#2B1D14"],
  ["#E3EFE6", "#1E4D36"],
] as const;
function tone(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COVER_TONES[h % COVER_TONES.length];
}

interface Featured {
  kind: "story" | "video";
  id: string;
  title: string;
  level: string;
  img: string | null;
  /** Truyện: ảnh bìa dọc 3:4, in rõ bên phải banner, nền là bìa làm mờ */
  cover?: string | null;
}

interface HistoryItem {
  kind: "story" | "video";
  id: string;
  href: string;
  title: string;
  meta: string;
  pct: number;
  /** Truyện: bìa dọc; video: ảnh YouTube */
  img: string | null;
}

const ytThumb = (youtubeId: string) => `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`;

function fill(s: string, n: number) {
  return s.replace("{n}", String(n));
}

function todayKey(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function HomeClient() {
  const { ui, lang, profile, ready } = useLang();
  const router = useRouter();
  const progress = useLocalJson(PROGRESS_KEY, EMPTY_PROGRESS);
  const deck = useLocalJson(DECK_KEY, EMPTY_DECK);
  const activity = useLocalJson(ACTIVITY_KEY, EMPTY_ACTIVITY);

  useEffect(() => {
    if (ready && !profile.onboarded) router.replace("/onboarding");
  }, [ready, profile.onboarded, router]);

  // Giờ hiện tại chỉ đọc sau khi mount (prerender không được dùng new Date()); 0 = chưa có.
  const [now, setNow] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(t);
  }, []);
  // activity là phụ thuộc để streak tính lại khi có hoạt động mới
  const streak = useMemo(() => (now && activity ? getStreak() : 0), [activity, now]);
  const minutesToday = now ? activity[todayKey(now)]?.minutes ?? 0 : 0;
  const due = useMemo(() => (now ? deck.filter((c) => c.due <= now).length : 0), [deck, now]);

  // Lịch sử đọc/xem (localStorage, đồng bộ lên tài khoản khi đăng nhập), mới nhất trước
  const history = useMemo((): HistoryItem[] => {
    const out: HistoryItem[] = [];
    for (const [id, p] of Object.entries(progress).sort((a, b) => b[1].updatedAt - a[1].updatedAt)) {
      const pct = Math.min(100, Math.round((p.pos / Math.max(1, p.total)) * 100));
      const story = STORY_INDEX.find((s) => s.id === id);
      if (story) {
        out.push({ kind: "story", id, href: `/read/${id}`, title: pickText(story.titles, lang), meta: story.level, pct, img: coverFor(story.cover, story.coverLangs, lang) ?? null });
        continue;
      }
      const video = VIDEO_INDEX.find((v) => v.id === id);
      if (video) out.push({ kind: "video", id, href: `/watch/${id}`, title: pickText(video.titles, lang), meta: video.level, pct, img: ytThumb(video.youtubeId) });
    }
    return out;
  }, [progress, lang]);

  const resume = useMemo((): HistoryItem | null => {
    // Ưu tiên bài đang dở; nếu mọi bài đã xong thì bài gần nhất
    const open = history.find((h) => h.pct < 100) ?? history[0];
    if (open) return open;
    const first = recommendFirst(profile.level, profile.interests);
    return first
      ? { kind: "story", id: first.id, href: `/read/${first.id}`, title: pickText(first.titles, lang), meta: first.level, pct: 0, img: coverFor(first.cover, first.coverLangs, lang) ?? null }
      : null;
  }, [history, lang, profile.level, profile.interests]);
  const recent = useMemo(() => history.filter((h) => h.id !== resume?.id).slice(0, 8), [history, resume]);

  const newest = useMemo(() => LISTED_STORIES.slice(-8).reverse(), []);
  const newVideos = useMemo(() => VIDEO_INDEX.slice(-6).reverse(), []);
  // "Đang hot": truyện chuẩn v2 mới nhất (có audio liền) + video mới nhất của từng kênh
  const featured = useMemo((): Featured[] => {
    const stories = LISTED_STORIES.filter((s) => s.audioTrack).slice(-3).reverse()
      .map((s): Featured => ({ kind: "story", id: s.id, title: pickText(s.titles, lang), level: s.level, img: null, cover: coverFor(s.cover, s.coverLangs, lang) ?? null }));
    const videos = SERIES.map((k) => [...VIDEO_INDEX].reverse().find((v) => seriesOf(v.id) === k.key)).filter((v) => !!v)
      .map((v): Featured => ({ kind: "video", id: v.id, title: pickText(v.titles, lang), level: v.level, img: `https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg` }));
    const out: Featured[] = [];
    for (let i = 0; i < Math.max(stories.length, videos.length); i++) {
      if (videos[i]) out.push(videos[i]);
      if (stories[i]) out.push(stories[i]);
    }
    return out;
  }, [lang]);

  // Đầu trang chủ: logo, chuỗi ngày, ngôn ngữ, đăng nhập. Tên ngôn ngữ/nút đăng nhập dài ngắn tuỳ
  // ngôn ngữ, nên đo thật: tràn thì thu gọn từng bậc (xem .home-header trong globals.css).
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const fit = () => {
      for (const level of ["0", "1", "2"]) {
        el.dataset.fit = level;
        if (el.scrollWidth <= el.clientWidth) break;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [streak, lang]);

  const hour = now ? new Date(now).getHours() : 12;
  const greet = hour < 11 ? ui.home.morning : hour < 18 ? ui.home.afternoon : ui.home.evening;

  return (
    <div className="page">
      <header ref={headerRef} className="home-header" data-fit="0" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {/* Logo MiraiGo do Việt thiết kế (/mnt/project-files/miraigo/brand/logo-original-2048.jpeg) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-192.png" alt="" aria-hidden width={32} height={32} style={{ borderRadius: 8, display: "block" }} />
        <span className="home-brand" style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-.02em", color: "var(--navy)" }}>{ui.app.name}</span>
        {streak > 0 && (
          <span
            aria-label={fill(ui.home.streak, streak)}
            style={{
              marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", whiteSpace: "nowrap",
              borderRadius: 999, background: "var(--card)", border: "1px solid var(--border)", fontSize: 13, fontWeight: 700,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C2410C" strokeWidth="2" aria-hidden>
              <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z" />
            </svg>
            <span className="lang-full">{fill(ui.home.streak, streak)}</span>
            <span className="lang-short">{streak}</span>
          </span>
        )}
        <span style={{ marginLeft: streak > 0 ? 0 : "auto", display: "flex", alignItems: "center", gap: 8 }}>
          <HeaderLanguage />
          <HeaderAccount />
        </span>
      </header>
      <InstallApp />

      <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1.25, marginTop: 14 }}>
        {greet}
        {profile.name ? `, ${profile.name}` : ""}
      </h1>
      <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{fill(ui.home.todayMinutes, minutesToday)}</div>

      <h2 style={{ fontSize: 17, fontWeight: 700, margin: "16px 0 10px" }}>{ui.home.hot}</h2>
      <div style={{ display: "flex", gap: 12, overflowX: "auto", scrollSnapType: "x mandatory", margin: "0 -20px", padding: "0 20px 4px" }}>
        {featured.map((f) => (
          <Link
            key={f.id}
            href={f.kind === "video" ? `/watch/${f.id}` : `/read/${f.id}`}
            style={{
              position: "relative", width: "82%", maxWidth: 320, flexShrink: 0, height: 180, borderRadius: 16, overflow: "hidden",
              scrollSnapAlign: "start", textDecoration: "none", color: "#fff",
              background: f.img ? "#000" : tone(f.id)[0],
            }}
          >
            {f.img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.img} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            ) : f.cover ? (
              <>
                {/* Nền: chính bìa đó phóng to, làm mờ; bên phải: bìa thật như cuốn sách đặt trên kệ */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.cover} alt="" aria-hidden style={{ position: "absolute", inset: -20, width: "calc(100% + 40px)", height: "calc(100% + 40px)", objectFit: "cover", filter: "blur(16px) brightness(.75)" }} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.cover} alt="" aria-hidden width={105} height={140} style={{ position: "absolute", right: 16, top: 14, width: 105, height: 140, objectFit: "cover", borderRadius: 6, boxShadow: "0 6px 16px rgba(0,0,0,.35)" }} />
              </>
            ) : null}
            <span style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,.75) 100%)" }} />
            <span style={{ position: "absolute", left: 14, right: f.cover ? 132 : 14, bottom: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, background: "rgba(255,255,255,.2)", borderRadius: 6, padding: "2px 7px" }}>
                {f.kind === "video" ? ui.tabs.video : ui.tabs.books} · {f.level}
              </span>
              <span style={{ display: "block", fontSize: 16, fontWeight: 700, lineHeight: 1.3, marginTop: 6 }}>{f.title}</span>
            </span>
          </Link>
        ))}
      </div>

      {resume && (
        <Link
          href={resume.href}
          style={{
            marginTop: 18, background: "var(--navy)", borderRadius: 18, padding: 14, display: "flex", gap: 14,
            alignItems: "center", textDecoration: "none", color: "#fff",
          }}
        >
          <HistoryThumb item={resume} dark />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 11, fontWeight: 700, letterSpacing: ".08em", color: "#B9C8E4", textTransform: "uppercase" }}>
              {resume.pct > 0 ? ui.home.continue : ui.home.startHere}
            </span>
            <span style={{ display: "block", fontSize: 16, fontWeight: 700, marginTop: 4, lineHeight: 1.3 }}>{resume.title}</span>
            {resume.pct > 0 && (
              <span style={{ display: "block", height: 4, borderRadius: 2, background: "rgba(255,255,255,.2)", marginTop: 10 }}>
                <span style={{ display: "block", width: `${resume.pct}%`, height: 4, borderRadius: 2, background: "var(--accent)" }} />
              </span>
            )}
          </span>
          <span
            aria-hidden
            style={{ width: 48, height: 48, borderRadius: "50%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="var(--navy)" /></svg>
          </span>
        </Link>
      )}

      {recent.length > 0 && (
        <>
          <h2 style={{ fontSize: 17, fontWeight: 700, margin: "20px 0 8px" }}>{ui.home.recent}</h2>
          <div className="card" style={{ padding: "4px 12px" }}>
            {recent.map((h, i) => (
              <Link
                key={h.id}
                href={h.href}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", textDecoration: "none", color: "inherit", borderTop: i ? "1px solid var(--border)" : 0 }}
              >
                <HistoryThumb item={h} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 14, fontWeight: 700, lineHeight: 1.3 }}>{h.title}</span>
                  <span style={{ display: "block", fontSize: 12, color: "var(--muted)", marginTop: 3 }}>
                    {h.kind === "video" ? ui.tabs.video : ui.tabs.books} · {h.meta} · {h.pct >= 100 ? ui.home.finished : `${h.pct}%`}
                  </span>
                  <span style={{ display: "block", height: 3, borderRadius: 2, background: "var(--border)", marginTop: 6 }}>
                    <span style={{ display: "block", width: `${h.pct}%`, height: 3, borderRadius: 2, background: "var(--accent)" }} />
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}

      <Link
        href="/library"
        className="card"
        style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "inherit" }}
      >
        <span
          aria-hidden
          style={{ width: 40, height: 40, borderRadius: 10, background: "#FDECEC", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#B91C2B" strokeWidth="2"><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M8 10h8M8 14h5" /></svg>
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>
            {due > 0 ? fill(ui.home.reviewDue, due) : ui.home.reviewEmpty}
          </span>
          <span style={{ display: "block", fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
            {due > 0 ? ui.home.reviewDueHint : ui.home.reviewEmptyHint}
          </span>
        </span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
      </Link>

      <div style={{ marginTop: 22, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <h2 style={{ fontSize: 17, fontWeight: 700 }}>{ui.home.newOnShelf}</h2>
        <Link href="/books" style={{ fontSize: 13, fontWeight: 600, color: "var(--navy)", textDecoration: "none" }}>{ui.common.seeAll}</Link>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 10, overflowX: "auto", paddingBottom: 4 }}>
        {newest.map((s) => (
          <Link key={s.id} href={`/read/${s.id}`} style={{ width: 96, flexShrink: 0, textDecoration: "none", color: "inherit" }}>
            <StoryCover story={s} title={pickText(s.titles, lang)} width={96} />
          </Link>
        ))}
      </div>

      <div style={{ marginTop: 22, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <h2 style={{ fontSize: 17, fontWeight: 700 }}>{ui.home.newVideos}</h2>
        <Link href="/video" style={{ fontSize: 13, fontWeight: 600, color: "var(--navy)", textDecoration: "none" }}>{ui.common.seeAll}</Link>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 10, overflowX: "auto", paddingBottom: 4 }}>
        {newVideos.map((v) => (
          <Link key={v.id} href={`/watch/${v.id}`} style={{ width: 168, flexShrink: 0, textDecoration: "none", color: "inherit" }}>
            <span className="thumb" style={{ width: 168, height: 95, display: "block" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" />
            </span>
            <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35, marginTop: 6, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" } as React.CSSProperties}>
              {pickText(v.titles, lang)}
            </span>
          </Link>
        ))}
      </div>

      <Link href="/paths" className="card" style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "inherit" }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{ui.paths.title}</span>
          <span style={{ display: "block", fontSize: 12, color: "var(--muted)", marginTop: 2, lineHeight: 1.4 }}>{ui.paths.subtitle}</span>
        </span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
      </Link>
      <Link href="/grammar" className="card" style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "inherit" }}>
        <span aria-hidden lang="ja" style={{ width: 40, height: 40, borderRadius: 10, background: "var(--navy)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, flexShrink: 0, fontFamily: "'Noto Serif JP', serif" }}>文法</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{ui.grammar.entry}</span>
          <span style={{ display: "block", fontSize: 12, color: "var(--muted)", marginTop: 2, lineHeight: 1.4 }}>{ui.grammar.entryHint}</span>
        </span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
      </Link>
    </div>
  );
}

/** Ảnh nhỏ của một mục lịch sử: bìa dọc (truyện) hoặc ảnh YouTube 16:9 (video), kèm cấp độ. */
function HistoryThumb({ item, dark = false }: { item: HistoryItem; dark?: boolean }) {
  const video = item.kind === "video";
  const w = video ? 96 : 54;
  const h = video ? 54 : 72;
  const [bg] = tone(item.id);
  return (
    <span aria-hidden style={{ position: "relative", width: w, height: h, flexShrink: 0, borderRadius: 6, overflow: "hidden", background: video ? "#000" : bg, boxShadow: dark ? "0 2px 6px rgba(0,0,0,.3)" : "0 1px 3px rgba(20,33,61,.15)" }}>
      {item.img && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.img} alt="" loading="lazy" width={w} height={h} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      )}
      {video && (
        <span style={{ position: "absolute", left: 4, bottom: 4, fontSize: 10, fontWeight: 800, background: "rgba(255,255,255,.92)", color: "#14213D", borderRadius: 4, padding: "0 4px" }}>{item.meta}</span>
      )}
    </span>
  );
}
