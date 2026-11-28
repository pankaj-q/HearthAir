import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { CommuteMode, FamilyProfile, HeatingSource } from "@shared/types";

interface FamilyProfileDialogProps {
  open: boolean;
  profile: FamilyProfile;
  busy: boolean;
  onClose: () => void;
  onSave: (patch: Partial<FamilyProfile>) => Promise<void>;
}

export function FamilyProfileDialog({
  open,
  profile,
  busy,
  onClose,
  onSave,
}: FamilyProfileDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [kidsCount, setKidsCount] = useState(profile.kidsCount);
  const [hasAsthmaOrElderly, setHasAsthmaOrElderly] = useState(profile.hasAsthmaOrElderly);
  const [heatingSource, setHeatingSource] = useState<HeatingSource>(profile.heatingSource);
  const [commuteMode, setCommuteMode] = useState<CommuteMode>(profile.commuteMode);
  const [hasHepaPurifier, setHasHepaPurifier] = useState(profile.hasHepaPurifier);

  useEffect(() => {
    setKidsCount(profile.kidsCount);
    setHasAsthmaOrElderly(profile.hasAsthmaOrElderly);
    setHeatingSource(profile.heatingSource);
    setCommuteMode(profile.commuteMode);
    setHasHepaPurifier(profile.hasHepaPurifier);
  }, [profile]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onSave({
      kidsCount,
      hasAsthmaOrElderly,
      heatingSource,
      commuteMode,
      hasHepaPurifier,
    });
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="family-dialog-title"
      className="m-auto w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 text-[var(--ink-primary)] backdrop:bg-black/35"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-4">
        <h2 id="family-dialog-title" className="text-base font-semibold">
          Household Setup
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close household setup"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <div>
          <label htmlFor="kids-count" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
            Children at home
          </label>
          <select
            id="kids-count"
            name="kidsCount"
            value={kidsCount}
            onChange={(e) => setKidsCount(Number(e.target.value))}
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
          >
            <option value={0}>0 children</option>
            <option value={1}>1 child</option>
            <option value={2}>2 children</option>
            <option value={3}>3+ children</option>
          </select>
        </div>

        <div>
          <label htmlFor="heating-source" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
            Primary winter heating
          </label>
          <select
            id="heating-source"
            name="heatingSource"
            value={heatingSource}
            onChange={(e) => setHeatingSource(e.target.value as HeatingSource)}
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
          >
            <option value="electric">Electric / Heat Pump</option>
            <option value="gas">Natural Gas Furnace / Boiler</option>
            <option value="wood_or_pellet">Wood / Pellet Fireplace</option>
            <option value="district">District / Central Building Heat</option>
          </select>
        </div>

        <div>
          <label htmlFor="commute-mode" className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]">
            Main school &amp; work commute
          </label>
          <select
            id="commute-mode"
            name="commuteMode"
            value={commuteMode}
            onChange={(e) => setCommuteMode(e.target.value as CommuteMode)}
            className="h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
          >
            <option value="car_mixed">Gas / Diesel Car</option>
            <option value="ev_or_carpool">EV or Shared Carpool</option>
            <option value="walk_transit">Walk / Public Transit</option>
            <option value="work_from_home">Mostly Home-Based</option>
          </select>
        </div>

        <fieldset className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
          <legend className="px-1 text-xs font-semibold text-[var(--ink-secondary)]">
            Respiratory &amp; Filtration Context
          </legend>

          <div className="flex items-center gap-2.5">
            <input
              id="asthma-elderly"
              type="checkbox"
              checked={hasAsthmaOrElderly}
              onChange={(e) => setHasAsthmaOrElderly(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-pine)]"
            />
            <label htmlFor="asthma-elderly" className="text-xs text-[var(--ink-primary)]">
              Asthma, respiratory sensitivity, or elderly adults at home
            </label>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              id="hepa-purifier"
              type="checkbox"
              checked={hasHepaPurifier}
              onChange={(e) => setHasHepaPurifier(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-pine)]"
            />
            <label htmlFor="hepa-purifier" className="text-xs text-[var(--ink-primary)]">
              We already own a commercial HEPA air purifier
            </label>
          </div>
        </fieldset>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-9 rounded-lg bg-[var(--accent-pine)] px-4 text-xs font-medium text-white hover:bg-[var(--accent-pine-hover)] disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save Household Profile"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
