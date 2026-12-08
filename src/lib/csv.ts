/** CSV export with a metadata header. Synthetic exports are prefixed DEMO_ and labelled in-file. */
export function toCsv(meta: Record<string, string>, header: string[], rows: (string | number | null)[][]): string {
  const esc = (v: string | number | null) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n#]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const metaLines = Object.entries(meta).map(([k, v]) => `# ${k}: ${v}`);
  return [...metaLines, header.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n") + "\n";
}

export function downloadText(filename: string, text: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportName(base: string, synthetic: boolean): string {
  return `${synthetic ? "DEMO_" : ""}${base.replace(/[^a-z0-9_.-]+/gi, "_")}.csv`;
}
