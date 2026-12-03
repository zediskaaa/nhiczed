"use client";

import { useState } from "react";
import {
  CURATED_EDITION_LIST,
  EXPLICIT_MILESTONE_EDITIONS,
  MATERIAL_EDITION_PRESETS,
} from "@/editions/catalog";
import { EVOLUTION_STYLE_MODULES } from "@/editions/evolution-choreography";
import type { EvolutionStyleId, SculptureEdition } from "@/editions/types";

interface DevEditionStudioProps {
  activeEdition: SculptureEdition;
  isBusy: boolean;
  onTriggerEvolution: (
    nextEdition: SculptureEdition,
    styleOverride: EvolutionStyleId | null,
    playbackRate?: number
  ) => void;
  onTestFullReplay: (playbackRate?: number) => void;
  onResetMilestoneGuess: () => void;
  onSnapEdition: (edition: SculptureEdition) => void;
  onResetToLiveCalendar: () => void;
  onCloseStudio: () => void;
}

const MILESTONE_LIST = Object.values(EXPLICIT_MILESTONE_EDITIONS);
const STYLE_LIST = Object.values(EVOLUTION_STYLE_MODULES);

export function DevEditionStudio({
  activeEdition,
  isBusy,
  onTriggerEvolution,
  onTestFullReplay,
  onResetMilestoneGuess,
  onSnapEdition,
  onResetToLiveCalendar,
  onCloseStudio,
}: DevEditionStudioProps) {
  const [selectedEditionId, setSelectedEditionId] = useState<string>(
    "diamond-crystal"
  );
  const [selectedStyle, setSelectedStyle] = useState<string>("auto");
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);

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
    onTriggerEvolution(target, override, playbackRate);
  };

  return (
    <aside
      aria-label="Development Edition & Evolution Preview Studio"
      className="pointer-events-auto fixed bottom-5 right-5 z-40 w-[336px] max-w-[calc(100vw-2.5rem)] rounded-2xl border border-white/15 bg-[#0D1014]/94 backdrop-blur-xl p-4 text-xs text-[#C6CDD2] shadow-[0_24px_60px_rgba(0,0,0,0.78)]"
    >
      <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/10">
        <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#F0F2F4]">
          Dev Studio ({CURATED_EDITION_LIST.length} Editions · {STYLE_LIST.length} Styles)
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
            Target Material Edition
          </span>
          <select
            value={selectedEditionId}
            onChange={(e) => setSelectedEditionId(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#14181C] px-2.5 py-2 text-xs text-[#F0F2F4] outline-none"
          >
            <optgroup label={`${CURATED_EDITION_LIST.length} Curated Material Editions`}>
              {CURATED_EDITION_LIST.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  [{ed.family}] {ed.name}
                </option>
              ))}
            </optgroup>
            {MILESTONE_LIST.length > 0 ? (
              <optgroup label="Explicit Overrides (YYYY-MM)">
                {MILESTONE_LIST.map((ed) => (
                  <option key={ed.id} value={ed.id}>
                    {ed.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </label>

        <label className="block">
          <span className="block text-[10px] uppercase tracking-[0.18em] text-[#8B969C] mb-1">
            6-Phase Evolution Style
          </span>
          <select
            value={selectedStyle}
            onChange={(e) => setSelectedStyle(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#14181C] px-2.5 py-2 text-xs text-[#F0F2F4] outline-none"
          >
            <option value="auto">Edition Assigned Style</option>
            {STYLE_LIST.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#8B969C]">
            Playback Speed
          </span>
          <div className="inline-flex rounded-md border border-white/12 overflow-hidden">
            {[1.0, 0.5].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                className={`px-2.5 py-1 text-[10px] cursor-pointer transition-colors ${
                  playbackRate === rate
                    ? "bg-white/16 text-[#F0F2F4]"
                    : "text-[#8B969C] hover:text-[#F0F2F4]"
                }`}
              >
                {rate === 1 ? "1.0x" : "0.5x Slow"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={handlePlayEvolution}
            className="col-span-2 h-9 rounded-lg border border-white/25 bg-white/10 hover:bg-white/16 disabled:opacity-45 text-[#F0F2F4] text-xs font-normal tracking-[0.04em] transition-colors cursor-pointer"
          >
            Play Continuous Evolution
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onTestFullReplay(playbackRate)}
            className="col-span-2 h-8 rounded-lg border border-white/18 bg-white/5 hover:bg-white/10 disabled:opacity-45 text-[#C6CDD2] text-[11px] transition-colors cursor-pointer"
          >
            Test Full Celebrate Again Replay
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onResetMilestoneGuess}
            className="col-span-2 h-8 rounded-lg border border-white/15 bg-white/[0.03] hover:bg-white/8 disabled:opacity-45 text-[#C6CDD2] text-[11px] transition-colors cursor-pointer"
          >
            Reset Current Milestone Guess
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

        {/* Quick Future Milestone Number Preview Links */}
        <div className="pt-2.5 mt-1 border-t border-white/10">
          <span className="block text-[10px] uppercase tracking-[0.18em] text-[#8B969C] mb-1.5">
            Test Milestone Dates
          </span>
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <a
              href="/?studio=1"
              className="text-center py-1.5 rounded-md border border-white/10 hover:border-white/25 text-[#C6CDD2]"
            >
              Dec 2026 (14th)
            </a>
            <a
              href="/?simulate=jan2027&studio=1"
              className="text-center py-1.5 rounded-md border border-white/10 hover:border-white/25 text-[#C6CDD2]"
            >
              Jan 2027 (15th)
            </a>
            <a
              href="/?simulate=feb2027&studio=1"
              className="text-center py-1.5 rounded-md border border-white/10 hover:border-white/25 text-[#C6CDD2]"
            >
              Feb 2027 (16th)
            </a>
            <a
              href="/?simulate=anniversary&studio=1"
              className="text-center py-1.5 rounded-md border border-white/10 hover:border-white/25 text-[#C6CDD2]"
            >
              Oct 2027 (2nd Anniv)
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
}
