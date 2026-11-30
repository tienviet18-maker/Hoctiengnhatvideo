// Mọi cách viết của một mẫu ngữ pháp: tách "/", bỏ chú thích trong ngoặc.
// Giữ đồng bộ với patternKeys trong scripts/grammar/build.mjs (file links được dựng theo đúng hàm này).
export function patternKeys(p: string): string[] {
  const out = new Set<string>();
  for (const alt of p.split(/[/／]/)) {
    const a = alt.replace(/[〜～\s・、，？?！!。]/g, "");
    out.add(a.replace(/[(（][^)）]*[)）]/g, ""));
    out.add(a.replace(/[(（]([ぁ-ん]+)[)）]/g, "$1").replace(/[(（][^)）]*[)）]/g, ""));
  }
  out.delete("");
  return [...out];
}
