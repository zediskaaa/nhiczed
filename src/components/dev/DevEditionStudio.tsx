"use client";

import { useState } from "react";
import {
  EXPLICIT_MILESTONE_EDITIONS,
  MATERIAL_EDITION_PRESETS,
} from "@/editions/catalog";
import { EVOLUTION_STYLE_MODULES } from "@/editions/evolution-choreography";
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";

interface DevEditionStudioProps {
  activeEdition: SculptureEdition;
  onTriggerEvolution: (
    nextEdition: SculptureEdition,
    styleOverride: EvolutionStyleId | null
  ) => void;
  onSnapEdition: (edition: SculptureEdition) => void;
  onResetToLiveCalendar: () => void;
  onCloseStudio: () => void;
}

const PRESET_LIST = Object.values(MATERIAL_EDITION_PRESETS);
const MILESTONE_LIST = Object.values(EXPLICIT_MILESTONE_EDITIONS);
const STYLE_LIST = Object.values(EVOLUTION_STYLE_MODULES);

export function DevEditionStudio({
  activeEdition,
  onTriggerEvolution,
  onSnapEdition,
  onResetToLiveCalendar,
  onCloseStudio,
}: DevEditionStudioProps) {
  const [selectedEditionId, setSelectedEditionId] = useState<string>(
    "anniversary-diamond-crystal"
  );
  const [selectedStyle, setSelectedStyle] = useState<string>("auto");

  const resolveSelected = (): SculptureEdition => {
    return (
      MATERIAL_EDITION_PRESETS[selectedEditionId] ??
      EXPLICIT_MILESTONE_EDITIONS[selectedEditionId] ??
      activeEdition
    );
  };

  const handlePlayEvolution = () => {
    const target = resolveSelected();
    const override =
      selectedStyle === "auto" ? null : (selectedStyle as EvolutionStyleId);
    onTriggerEvolution(target, override);
  };

  return (
    <aside
      aria-label="Development Edition & Evolution Preview Studio"
      className="pointer-events-auto fixed bottom-5 right-5 z-40 w-[320px] max-w-[calc(100vw-2.5rem)] rounded-2xl border border-white/15 bg-[#0D1014]/92 backdrop-blur-xl p-4 text-xs text-[#C6CDD2] shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
    >
      <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/10">
        <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#F0F2F4]">
          Dev Sculpture Studio
        </span>
        <button
          type="button"
          onClick={onCloseStudio}
          className="text-[10px] uppercase tracking-[0.16em] text-[#8B969C] hover:text-[#F0F2F4] cursor-pointer px-1.5 py-1"
        >
          Hide
        </button>
      </div>

      <p className="text-[11px] text-[#8B969C] mb-3 truncate">
        Active: <span className="text-[#F0F2F4]">{activeEdition.name}</span>
      </p>

      <div className="space-y-2.5">
        <label className="block">
          <span className="block text-[10px] uppercase tracking-[0.18em] text-[#8B969C] mb-1">
            Target Edition
          </span>
          <select
            value={selectedEditionId}
            onChange={(e) => setSelectedEditionId(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#14181C] px-2.5 py-2 text-xs text-[#F0F2F4] outline-none"
          >
            <optgroup label="Material Archetypes">
              {PRESET_LIST.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Scheduled Milestones (YYYY-MM)">
              {MILESTONE_LIST.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>

        <label className="block">
          <span className="block text-[10px] uppercase tracking-[0.18em] text-[#8B969C] mb-1">
            Evolution Choreography
          </span>
          <select
            value={selectedStyle}
            onChange={(e) => setSelectedStyle(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#14181C] px-2.5 py-2 text-xs text-[#F0F2F4] outline-none"
          >
            <option value="auto">Edition Default Style</option>
            {STYLE_LIST.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2 pt-1.5">
          <button
            type="button"
            onClick={handlePlayEvolution}
            className="col-span-2 h-9 rounded-lg border border-white/25 bg-white/10 hover:bg-white/16 text-[#F0F2F4] text-xs font-normal tracking-[0.04em] transition-colors cursor-pointer"
          >
            Play 5-Phase Evolution
          </button>

          <button
            type="button"
            onClick={() => onSnapEdition(resolveSelected())}
            className="h-8 rounded-lg border border-white/12 bg-transparent hover:bg-white/6 text-[#C6CDD2] text-[11px] transition-colors cursor-pointer"
          >
            Apply Instant
          </button>

          <button
            type="button"
            onClick={onResetToLiveCalendar}
            className="h-8 rounded-lg border border-white/12 bg-transparent hover:bg-white/6 text-[#8B969C] hover:text-[#F0F2F4] text-[11px] transition-colors cursor-pointer"
          >
            Live Manila
          </button>
        </div>
      </div>
    </aside>
  );
}
