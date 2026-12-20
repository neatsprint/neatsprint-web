"use client";

import { Loader2, Save } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export type SettingsValues = {
  timezone: string;
  date_format: string;
  week_start: string;
  privacy_window_hours: number;
  screenshot_interval_min: number;
  screenshot_interval_max: number;
  retention_days: number;
  aggregation_threshold: number;
  allow_time_without_sprint: boolean;
  idle_threshold_minutes: number;
  min_agent_version: string | null;
  enforce_agent_version: boolean;
  require_managed_devices: boolean;
};

export function SettingsForm({
  initial,
  canEdit,
}: {
  initial: SettingsValues;
  canEdit: boolean;
}) {
  const [values, setValues] = useState(initial);
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    setError(null);
    if (values.screenshot_interval_min > values.screenshot_interval_max) {
      setError("The minimum screenshot interval must not exceed the maximum.");
      setPending(false);
      return;
    }
    try {
      const response = await fetch("/api/session/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.detail ?? "Settings could not be saved.");
        toast.error("Settings not saved", body.detail ?? "Check the highlighted fields.");
        return;
      }
      setMessage("Settings saved.");
      toast.success("Settings saved");
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-[13px] font-medium">
          Timezone
          <input
            list="timezone-presets"
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.timezone}
            disabled={!canEdit}
            onChange={(event) => update("timezone", event.target.value)}
          />
          <datalist id="timezone-presets">
            {[
              "UTC",
              "Europe/London",
              "Europe/Berlin",
              "Europe/Paris",
              "Asia/Colombo",
              "Asia/Kolkata",
              "Asia/Singapore",
              "Asia/Tokyo",
              "Australia/Sydney",
              "America/New_York",
              "America/Chicago",
              "America/Denver",
              "America/Los_Angeles",
            ].map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            IANA zone, e.g. Asia/Colombo.
          </span>
        </label>
        <label className="text-[13px] font-medium">
          Date and time format
          <input
            list="date-format-presets"
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.date_format}
            disabled={!canEdit}
            onChange={(event) => update("date_format", event.target.value)}
          />
          <datalist id="date-format-presets">
            <option value="yyyy-MM-dd HH:mm" />
            <option value="dd/MM/yyyy HH:mm" />
            <option value="MM/dd/yyyy HH:mm" />
            <option value="dd MMM yyyy HH:mm" />
            <option value="yyyy-MM-dd" />
          </datalist>
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            Tokens: yyyy, MM, dd, HH, mm. Used in reports and exports.
          </span>
        </label>
        <label className="text-[13px] font-medium">
          Week starts on
          <select
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.week_start}
            disabled={!canEdit}
            onChange={(event) => update("week_start", event.target.value)}
          >
            <option value="monday">Monday</option>
            <option value="sunday">Sunday</option>
          </select>
        </label>
        <label className="text-[13px] font-medium">
          Review window (hours)
          <input
            type="number"
            min={1}
            max={72}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.privacy_window_hours}
            disabled={!canEdit}
            onChange={(event) => update("privacy_window_hours", Number(event.target.value))}
          />
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            Applies to new captures; existing screenshots keep their original window.
          </span>
        </label>
        <label className="text-[13px] font-medium">
          Retention (days)
          <input
            type="number"
            min={1}
            max={365}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.retention_days}
            disabled={!canEdit}
            onChange={(event) => update("retention_days", Number(event.target.value))}
          />
        </label>
        <label className="text-[13px] font-medium">
          Screenshot interval min (minutes)
          <input
            type="number"
            min={1}
            max={120}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.screenshot_interval_min}
            disabled={!canEdit}
            onChange={(event) => update("screenshot_interval_min", Number(event.target.value))}
          />
        </label>
        <label className="text-[13px] font-medium">
          Screenshot interval max (minutes)
          <input
            type="number"
            min={1}
            max={240}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.screenshot_interval_max}
            disabled={!canEdit}
            onChange={(event) => update("screenshot_interval_max", Number(event.target.value))}
          />
        </label>
        <label className="text-[13px] font-medium">
          Aggregation threshold
          <input
            type="number"
            min={0}
            max={100}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.aggregation_threshold}
            disabled={!canEdit}
            onChange={(event) => update("aggregation_threshold", Number(event.target.value))}
          />
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            0 disables aggregation privacy mode.
          </span>
        </label>
        <label className="text-[13px] font-medium">
          Idle threshold (minutes)
          <input
            type="number"
            min={1}
            max={60}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            value={values.idle_threshold_minutes}
            disabled={!canEdit}
            onChange={(event) => update("idle_threshold_minutes", Number(event.target.value))}
          />
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            Inactivity shorter than this counts as work. A longer idle period is logged
            separately with a “IDLE at” marker.
          </span>
        </label>
        <label className="text-[13px] font-medium">
          Minimum desktop agent version
          <input
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            placeholder="e.g. 1.2.0 (leave empty to turn off)"
            value={values.min_agent_version ?? ""}
            disabled={!canEdit}
            onChange={(event) => {
              const next = event.target.value.trim();
              update("min_agent_version", next === "" ? null : next);
            }}
          />
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            Agents below this version are recorded on the Devices page. The platform floor can
            raise this minimum but never lower it.
          </span>
        </label>
      </div>

      <label className="flex items-start gap-3 text-[13px] font-medium">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4"
          checked={values.allow_time_without_sprint}
          disabled={!canEdit}
          onChange={(event) => update("allow_time_without_sprint", event.target.checked)}
        />
        <span>
          Allow logging time without a sprint
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            When off, every time entry must be assigned to a sprint.
          </span>
        </span>
      </label>

      <label className="flex items-start gap-3 text-[13px] font-medium">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4"
          checked={values.enforce_agent_version}
          disabled={!canEdit}
          onChange={(event) => update("enforce_agent_version", event.target.checked)}
        />
        <span>
          Enforce minimum desktop agent version
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            Off is log-only: below-minimum agents keep working and are recorded on the Devices
            page. On, blocked agents receive 426 agent_upgrade_required on session start,
            heartbeat and sync. The platform floor is always enforced.
          </span>
        </span>
      </label>

      <label className="flex items-start gap-3 text-[13px] font-medium">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4"
          checked={values.require_managed_devices}
          disabled={!canEdit}
          onChange={(event) => update("require_managed_devices", event.target.checked)}
        />
        <span>
          Require managed devices
          <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
            When on, only desktops an administrator has approved as Managed on the Devices page
            can start timers, capture leases or send heartbeats. Other devices receive 403
            managed_device_required. Managed is administrative approval of the registered device
            key, not hardware attestation.
          </span>
        </span>
      </label>

      {message ? <p className="text-[13px] text-[var(--success-600)]">{message}</p> : null}
      {error ? (
        <p role="alert" className="text-[13px] text-[var(--danger-600)]">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={!canEdit || pending}>
        {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
        Save settings
      </Button>
    </form>
  );
}
