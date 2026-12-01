export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderCardMarkdown(text: string): string {
  const escaped = escapeHtml(text || "");
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong class='font-extrabold text-slate-900'>$1</strong>")
    .replace(/`([^`]+)`/g, "<code class='rounded bg-slate-200/80 px-1.5 py-0.5 text-[0.85em] font-semibold text-emerald-800'>$1</code>")
    .replace(/\n/g, "<br/>");
}
