"use client";

import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { exerciseIndex as exercises, type Phase } from "@/data/exercises/index";
import { jointsList, muscleLabel, muscles, phaseMeta, type JointId } from "@/data/exercises/muscles";
import { BodyMap, type Gender } from "../body/BodyMap";
import { Segmented } from "../calc/ui";
import { Icon } from "../Icon";
import { ExerciseCard } from "./ExerciseCard";

/*
 * Exercise explorer – designed tablet-first (gym staff & trainers use tablets)
 * and mobile-first for members.
 *  · Sticky toolbar: search, collection tabs, Filters sheet with an active-count badge
 *  · Body panel shows ONE side at a time (bigger touch targets) with a Front/Back flip
 *  · Muscle chips under the body as a thumb-friendly alternative to tapping small parts
 *  · On phones a floating "See N exercises" button jumps to the results after a pick
 */

const PAGE = 12;
const levels = [
  { value: "all", label: "Any level" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "expert", label: "Advanced" },
] as const;
const categories = ["All", "Strength", "Stretch", "Cardio", "Plyometric", "Olympic lifting"] as const;

type Collection = "all" | "featured" | Phase;
const collections: { id: Collection; label: string }[] = [
  { id: "all", label: "All" },
  { id: "featured", label: "⭐ Featured" },
  { id: "warmup", label: "Warm-up" },
  { id: "cooldown", label: "Cool-down" },
  { id: "relax", label: "Relax" },
];

const equipmentOptions = (() => {
  const count = new Map<string, number>();
  exercises.forEach((e) => count.set(e.equipment, (count.get(e.equipment) ?? 0) + 1));
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
})();

// Muscles in head-to-toe order for the chip row, filtered per side
const frontMuscles = ["neck", "trapezius", "deltoids", "chest", "biceps", "forearm", "abs", "obliques", "quadriceps", "adductors", "calves"];
const backMuscles = ["neck", "trapezius", "deltoids", "upper-back", "triceps", "forearm", "lower-back", "gluteal", "hamstring", "calves"];

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-10 shrink-0 rounded-md border px-4 text-sm font-medium whitespace-nowrap transition active:scale-95 ${
        on ? "border-brand bg-brand text-ink" : "border-line bg-ink text-muted hover:border-white/25 hover:text-paper"
      }`}
    >
      {children}
    </button>
  );
}

export function ExerciseExplorer() {
  // Deep link: /exercises?muscle=hamstring pre-selects that muscle (and flips to the back view if needed)
  const params = useSearchParams();
  const linked = params.get("muscle");
  const initialMuscle = linked && muscles[linked] ? linked : null;

  const [gender, setGender] = useState<Gender>("male");
  const [side, setSide] = useState<"front" | "back">(
    initialMuscle && !frontMuscles.includes(initialMuscle) && backMuscles.includes(initialMuscle) ? "back" : "front",
  );
  const [mode, setMode] = useState<"muscles" | "joints">("muscles");
  const [selected, setSelected] = useState<string[]>(initialMuscle ? [initialMuscle] : []);
  const [target, setTarget] = useState<string | null>(null);
  const [joint, setJoint] = useState<JointId | null>(null);
  const [equipment, setEquipment] = useState<string[]>([]);
  const [level, setLevel] = useState<(typeof levels)[number]["value"]>("all");
  const [category, setCategory] = useState<(typeof categories)[number]>("All");
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState<Collection>("all");
  const [shown, setShown] = useState(PAGE);
  const [sheet, setSheet] = useState(false);
  const [resultsVisible, setResultsVisible] = useState(true);
  const resultsRef = useRef<HTMLDivElement>(null);

  const page = () => setShown(PAGE);
  const toggleMuscle = (slug: string) => {
    setSelected((s) => (s.includes(slug) ? s.filter((x) => x !== slug) : [...s, slug]));
    setTarget(null);
    page();
  };

  const targetChips = selected.flatMap((s) => muscles[s]?.targets ?? []);
  const filterCount = equipment.length + (level !== "all" ? 1 : 0) + (category !== "All" ? 1 : 0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = exercises
      .filter((e) => (collection === "all" ? true : collection === "featured" ? e.featured : e.phases.includes(collection)))
      .filter((e) => (mode === "joints" ? (joint ? e.joints.includes(joint) : e.joints.length > 0) : true))
      .filter((e) => (mode === "muscles" && selected.length ? selected.some((m) => e.primary.includes(m) || e.secondary.includes(m)) : true))
      .filter((e) => (target ? e.targets.includes(target) : true))
      .filter((e) => (equipment.length ? equipment.includes(e.equipment) : true))
      .filter((e) => (level === "all" ? true : e.level === level))
      .filter((e) => (category === "All" ? true : e.category === category))
      .filter((e) => (q ? e.name.toLowerCase().includes(q) : true));
    if (mode === "muscles" && selected.length) {
      list.sort(
        (a, b) =>
          Number(selected.some((m) => b.primary.includes(m))) - Number(selected.some((m) => a.primary.includes(m))) ||
          Number(b.featured) - Number(a.featured),
      );
    }
    return list;
  }, [collection, mode, joint, selected, target, equipment, level, category, query]);

  const heading =
    mode === "joints"
      ? joint
        ? `${jointsList.find((j) => j.id === joint)?.label} mobility`
        : "Mobility & recovery"
      : selected.length
        ? `${selected.map(muscleLabel).join(" + ")}${target ? ` · ${target}` : ""}`
        : collection === "featured"
          ? "Featured exercises"
          : collection !== "all"
            ? phaseMeta[collection].label
            : "All exercises";

  const hasSelection = (mode === "muscles" && selected.length > 0) || (mode === "joints" && !!joint);

  // Track whether the results header is on screen (drives the mobile jump button)
  useEffect(() => {
    const el = resultsRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setResultsVisible(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: "0px 0px -20% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Lock page scroll while the filter sheet is open
  useEffect(() => {
    document.documentElement.style.overflow = sheet ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    if (sheet) window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [sheet]);

  const clearFilters = () => {
    setEquipment([]);
    setLevel("all");
    setCategory("All");
    page();
  };
  const resetAll = () => {
    clearFilters();
    setCollection("all");
    setSelected([]);
    setTarget(null);
    setJoint(null);
    setQuery("");
  };

  const chipMuscles = side === "front" ? frontMuscles : backMuscles;

  return (
    <div>
      {/* ── Sticky toolbar ─────────────────────────── */}
      <div className="sticky top-[80px] z-30 -mx-5 border-b border-line bg-ink/95 px-5 pt-3 pb-3 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search exercises</span>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-subtle" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                page();
              }}
              placeholder="Search 850+ exercises"
              className="h-12 w-full rounded-2xl border border-line bg-card pr-4 pl-12 text-paper outline-none placeholder:text-subtle focus:border-brand"
            />
          </label>
          <button
            type="button"
            onClick={() => setSheet(true)}
            className={`relative flex h-12 shrink-0 items-center gap-2 rounded-2xl border px-4 font-semibold transition ${
              filterCount ? "border-brand bg-brand-soft text-brand" : "border-line bg-card text-paper hover:border-white/25"
            }`}
            aria-haspopup="dialog"
            aria-label={filterCount > 0 ? `Filters, ${filterCount} active` : "Filters"}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            <span className="hidden sm:inline">Filters</span>
            {filterCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-ink">{filterCount}</span>}
          </button>
        </div>
        <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]" role="tablist" aria-label="Collections">
          {collections.map((c) => {
            const on = collection === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setCollection(c.id);
                  page();
                }}
                className={`relative h-10 shrink-0 rounded-md px-4 text-sm font-semibold whitespace-nowrap transition-colors ${on ? "text-ink" : "bg-card text-muted hover:text-paper"}`}
              >
                {on && <motion.span layoutId="collection-pill" className="absolute inset-0 rounded-md bg-brand" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span className="relative">{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(260px,300px)_1fr] lg:grid-cols-[340px_1fr] md:items-start">
        {/* ── Body panel ─────────────────────────────── */}
        <aside className="card overflow-hidden md:sticky md:top-[212px]">
          <div className="grid grid-cols-1 gap-2 p-3 min-[440px]:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
            <Segmented
              value={gender}
              onChange={setGender}
              options={[
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
              ]}
            />
            <Segmented
              value={mode}
              onChange={(m) => {
                setMode(m);
                page();
              }}
              options={[
                { value: "muscles", label: "Muscles" },
                { value: "joints", label: "Joints" },
              ]}
            />
          </div>

          <div className="relative px-3">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${gender}-${side}-${mode}`}
                initial={{ opacity: 0, rotateY: side === "back" ? -70 : 70 }}
                animate={{ opacity: 1, rotateY: 0 }}
                exit={{ opacity: 0, rotateY: side === "back" ? 70 : -70 }}
                transition={{ duration: 0.3 }}
                style={{ transformPerspective: 900 }}
                className="mx-auto h-[min(52vh,440px)] md:h-[min(56vh,520px)]"
              >
                <BodyMap
                  gender={gender}
                  side={side}
                  selected={selected}
                  onToggle={toggleMuscle}
                  jointsMode={mode === "joints"}
                  selectedJoint={joint}
                  onJoint={(j) => {
                    setJoint((cur) => (cur === j ? null : j));
                    page();
                  }}
                  className="h-full"
                />
              </motion.div>
            </AnimatePresence>

            {/* Front / back flip */}
            <div className="absolute top-2 right-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setSide((s) => (s === "front" ? "back" : "front"))}
                className="flex h-11 items-center gap-1.5 rounded-md border border-line bg-ink px-3 text-xs font-semibold transition hover:border-brand active:scale-95"
                aria-label={`Show ${side === "front" ? "back" : "front"} of body`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-brand" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                  <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" />
                </svg>
                {side === "front" ? "Back" : "Front"}
              </button>
            </div>
            <span className="absolute top-3 left-5 rounded-sm bg-white/5 px-2.5 py-1 text-[0.7rem] font-semibold tracking-wider text-subtle uppercase">{side}</span>
          </div>

          {/* Thumb-friendly chips */}
          <div className="border-t border-line p-3">
            {mode === "muscles" ? (
              <>
                <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible">
                  {chipMuscles.map((m) => (
                    <Chip key={m} on={selected.includes(m)} onClick={() => toggleMuscle(m)}>
                      {muscleLabel(m)}
                    </Chip>
                  ))}
                </div>
                <AnimatePresence initial={false}>
                  {targetChips.length > 0 && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <p className="mt-3 text-xs font-semibold tracking-wide text-subtle uppercase">Focus on</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {targetChips.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTarget((cur) => (cur === t ? null : t))}
                            className={`h-9 rounded-md border px-3 text-sm transition ${target === t ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:text-paper"}`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible">
                {jointsList.map((j) => (
                  <Chip
                    key={j.id}
                    on={joint === j.id}
                    onClick={() => {
                      setJoint((cur) => (cur === j.id ? null : j.id));
                      page();
                    }}
                  >
                    {j.label}
                  </Chip>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* ── Results ─────────────────────────────── */}
        <section aria-live="polite" className="min-w-0">
          <div ref={resultsRef} className="flex flex-wrap items-center justify-between gap-3 scroll-mt-[216px]">
            <div className="min-w-0">
              <h2 className="truncate text-xl font-semibold sm:text-2xl">{heading}</h2>
              <p className="text-sm text-subtle">{results.length} exercises</p>
            </div>
            {(hasSelection || filterCount > 0 || collection !== "all" || query) && (
              <button type="button" onClick={resetAll} className="h-10 rounded-md border border-line px-4 text-sm text-muted hover:text-paper">
                Clear all
              </button>
            )}
          </div>

          {/* Active filter chips */}
          {filterCount > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {equipment.map((e) => (
                <button key={e} type="button" onClick={() => setEquipment((cur) => cur.filter((x) => x !== e))} className="h-8 rounded-md bg-brand-soft px-3 text-sm text-brand">
                  {e} ×
                </button>
              ))}
              {level !== "all" && (
                <button type="button" onClick={() => setLevel("all")} className="h-8 rounded-md bg-brand-soft px-3 text-sm text-brand">
                  {levels.find((l) => l.value === level)?.label} ×
                </button>
              )}
              {category !== "All" && (
                <button type="button" onClick={() => setCategory("All")} className="h-8 rounded-md bg-brand-soft px-3 text-sm text-brand">
                  {category} ×
                </button>
              )}
            </div>
          )}

          <motion.div layout className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {results.slice(0, shown).map((ex) => (
                <motion.div
                  key={ex.slug}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                >
                  <ExerciseCard ex={ex} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>

          {results.length === 0 && (
            <div className="card mt-4 p-10 text-center text-muted">
              No exercises match.{" "}
              <button type="button" onClick={resetAll} className="font-semibold text-brand hover:underline">
                Clear all
              </button>
            </div>
          )}
          {shown < results.length && (
            <div className="mt-6 text-center">
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn btn-secondary w-full sm:w-auto">
                Show more ({results.length - shown} left)
              </button>
            </div>
          )}
        </section>
      </div>

      {/* ── Mobile jump-to-results button ─────────── */}
      <AnimatePresence>
        {hasSelection && !resultsVisible && (
          <motion.button
            type="button"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            onClick={() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="fixed bottom-5 left-1/2 z-40 flex h-12 -translate-x-1/2 items-center gap-2 rounded-lg bg-brand px-5 font-semibold text-ink shadow-pop md:hidden"
          >
            See {results.length} exercises
            <Icon name="arrow" className="h-4 w-4 rotate-90" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── Filters sheet ─────────────────────────── */}
      <AnimatePresence>
        {sheet && (
          <>
            <motion.div
              key="scrim"
              className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheet(false)}
            />
            <motion.div
              key="sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Filters"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="fixed inset-x-0 bottom-0 z-[61] mx-auto max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#111] p-5 pb-8 sm:p-7"
            >
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/15" aria-hidden />
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold">Filters</h3>
                <button type="button" onClick={clearFilters} className="text-sm text-subtle hover:text-paper">
                  Clear
                </button>
              </div>

              <p className="mt-6 text-sm font-medium text-muted">Equipment</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {equipmentOptions.map((eq) => (
                  <Chip
                    key={eq}
                    on={equipment.includes(eq)}
                    onClick={() => {
                      setEquipment((cur) => (cur.includes(eq) ? cur.filter((x) => x !== eq) : [...cur, eq]));
                      page();
                    }}
                  >
                    {eq}
                  </Chip>
                ))}
              </div>

              <p className="mt-6 text-sm font-medium text-muted">Level</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {levels.map((l) => (
                  <Chip key={l.value} on={level === l.value} onClick={() => setLevel(l.value)}>
                    {l.label}
                  </Chip>
                ))}
              </div>

              <p className="mt-6 text-sm font-medium text-muted">Type</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {categories.map((c) => (
                  <Chip key={c} on={category === c} onClick={() => setCategory(c)}>
                    {c === "All" ? "Any type" : c}
                  </Chip>
                ))}
              </div>

              <button type="button" onClick={() => setSheet(false)} className="btn btn-primary mt-8 w-full">
                Show {results.length} exercises
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
