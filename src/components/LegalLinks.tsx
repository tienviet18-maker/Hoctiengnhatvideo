"use client";

import { Fragment } from "react";
import { useLang } from "./LangProvider";
import { vimaiUrl } from "../lib/vimai";

type LegalKey = "terms" | "privacy" | "refund" | "seller" | "help";
const PATH = { terms: "terms", privacy: "privacy", refund: "refund", seller: "seller", help: "support" } as const;

/** Dòng link nhỏ tới điều khoản / chính sách của ViMai (vimai.jp), dùng ở paywall. Mở tab mới. */
export default function LegalLinks({ items, style }: { items: LegalKey[]; style?: React.CSSProperties }) {
  const { ui, lang } = useLang();
  return (
    <p style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.6, textAlign: "center", marginTop: 12, ...style }}>
      {items.map((k, i) => (
        <Fragment key={k}>
          {i > 0 && " · "}
          <a href={vimaiUrl(PATH[k], lang)} target="_blank" rel="noopener" style={{ color: "inherit", textDecoration: "underline" }}>
            {ui.legal[k]}
          </a>
        </Fragment>
      ))}
    </p>
  );
}

/** "Khi tiếp tục, bạn đồng ý với {terms} và {privacy}" với hai chỗ trống là link. Dùng ở màn đăng nhập. */
export function AgreeLine() {
  const { ui, lang } = useLang();
  const parts = ui.legal.agree.split(/(\{terms\}|\{privacy\})/);
  return (
    <p style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.55, textAlign: "center", marginTop: 12 }}>
      {parts.map((p, i) =>
        p === "{terms}" || p === "{privacy}" ? (
          <a key={i} href={vimaiUrl(p === "{terms}" ? "terms" : "privacy", lang)} target="_blank" rel="noopener" style={{ color: "inherit", textDecoration: "underline" }}>
            {p === "{terms}" ? ui.legal.terms : ui.legal.privacy}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </p>
  );
}
