export function formatCents(cents: number): string {
    const sign = cents < 0 ? "-" : "";
    return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

export function filterNumericInput(text: string): string {
    const cleaned = text.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) return parts[0] + "." + parts.slice(1).join("");
    if (parts[1] !== undefined && parts[1].length > 2) {
        return parts[0] + "." + parts[1].slice(0, 2);
    }
    return cleaned;
}

export function parseDollarsToCents(input: string): number | null {
    const n = parseFloat(input.replace(/[^0-9.]/g, ""));
    if (isNaN(n) || n < 0) return null;
    return Math.round(n * 100);
}

export function formatTimestamp(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatDate(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateTime(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleString([], {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}
