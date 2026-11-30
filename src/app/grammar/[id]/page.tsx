import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GrammarDetail from "./GrammarDetail";
import { GRAMMAR, getGrammar, neighbors } from "../../../lib/grammar";

export function generateStaticParams() {
  return GRAMMAR.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const g = getGrammar(id);
  if (!g) return {};
  const title = `${g.pattern} (${g.level}) — ${g.m.vi ?? g.m.en}`;
  const description = `Ngữ pháp ${g.pattern} ${g.level}: ${g.e.vi ?? g.e.en}`.slice(0, 160);
  return { title, description, alternates: { canonical: `/grammar/${id}` }, openGraph: { title, description, url: `/grammar/${id}`, type: "article" } };
}

export default async function GrammarItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = getGrammar(id);
  if (!g) notFound();
  return <GrammarDetail g={g} nav={neighbors(id)} />;
}
