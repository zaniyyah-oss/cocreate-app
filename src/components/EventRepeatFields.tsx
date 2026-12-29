import type { EventRepeatRule } from "@/lib/event-recurrence";

const FIELD = { background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 12px", font: "inherit", width: "100%", boxSizing: "border-box" as const };
export function EventRepeatFields({ value, onChange, startDate, allowNone = true }: { value: EventRepeatRule | null; onChange: (v: EventRepeatRule | null) => void; startDate: string; allowNone?: boolean }) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const patch = (p: Partial<EventRepeatRule>) => value && onChange({ ...value, ...p });
  const toggle = (values: number[], n: number) => values.includes(n) ? values.filter(x => x !== n) : [...values, n].sort((a,b) => a-b);
  return <div style={{ display: "flex", flexDirection: "column", gap: 10, color: "var(--foreground)", fontSize: 12 }}>
    <label style={{ display: "flex", flexDirection: "column", gap: 6, fontWeight: 600 }}>Repeats
      <select style={FIELD} value={value?.unit ?? "none"} onChange={e => {
        const unit = e.target.value;
        onChange(unit === "none" ? null : { unit: unit as EventRepeatRule["unit"], interval: value?.interval ?? 1, weekdays: value?.weekdays.length ? value.weekdays : [start.getUTCDay()], month_days: value?.month_days.length ? value.month_days : [start.getUTCDate()], until: value?.until ?? null });
      }}>
        {allowNone && <option value="none">Does not repeat</option>}<option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
      </select>
    </label>
    {value && <>
      <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>Repeat every ({value.unit === "daily" ? "days" : value.unit === "weekly" ? "weeks" : "months"})
        <input type="number" min={1} max={365} step={1} style={FIELD} value={value.interval} onChange={e => patch({ interval: Number(e.target.value) })} />
      </label>
      {value.unit !== "daily" && <div>
        <div style={{ marginBottom: 6 }}>{value.unit === "weekly" ? "On these weekdays" : "On these dates of the month"}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7,minmax(0,1fr))", gap: 5 }}>
          {(value.unit === "weekly" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : Array.from({ length: 31 }, (_, i) => String(i + 1))).map((label, i) => {
            const n = value.unit === "weekly" ? i : i + 1;
            const key = value.unit === "weekly" ? "weekdays" : "month_days";
            const selected = value[key].includes(n);
            return <button type="button" key={label} aria-label={value.unit === "weekly" ? label : `Day ${n}`} aria-pressed={selected} onClick={() => patch({ [key]: toggle(value[key], n) })} style={{ ...FIELD, padding: "8px 0", background: selected ? "var(--primary)" : "var(--card)", color: selected ? "var(--primary-foreground)" : "var(--foreground)", cursor: "pointer" }}>{label}</button>;
          })}
        </div>
        {value.unit === "monthly" && <p style={{ color: "var(--muted-foreground)", lineHeight: 1.5 }}>In shorter months, dates beyond the end fall on the last day.</p>}
      </div>}
      <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>Repeat until (optional)
        <input type="date" min={startDate} style={FIELD} value={value.until ?? ""} onChange={e => patch({ until: e.target.value || null })} />
      </label>
      <div style={{ color: "var(--muted-foreground)", lineHeight: 1.5 }}>Leave the end date empty to keep repeating. Saving changes applies to the whole schedule.</div>
    </>}
  </div>;
}