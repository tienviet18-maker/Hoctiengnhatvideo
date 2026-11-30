"use client";

import Link from "next/link";
import { useLang } from "../components/LangProvider";

export default function NotFoundBody() {
  const { ui } = useLang();
  return (
    <div className="page" style={{ textAlign: "center", paddingTop: 80 }}>
      <div aria-hidden style={{ fontSize: 44, fontWeight: 800, color: "var(--navy)", letterSpacing: "-.02em" }}>404</div>
      <h1 style={{ fontSize: 20, fontWeight: 800, marginTop: 10 }}>{ui.legal.nfTitle}</h1>
      <p style={{ fontSize: 14, color: "var(--muted)", marginTop: 8, lineHeight: 1.5 }}>{ui.legal.nfBody}</p>
      <Link href="/" className="btn-primary" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: 22, textDecoration: "none", maxWidth: 260 }}>
        {ui.legal.nfHome}
      </Link>
    </div>
  );
}
