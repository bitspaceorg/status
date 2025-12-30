"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type ItemType = "PROJECT" | "TOOL";
type ItemStatus =
  | "DEVELOPMENT"
  | "ACTIVE"
  | "PAUSED"
  | "INACTIVE"
  | "RESEARCH"
  | "PRODUCTION";
type Priority = "LOW" | "MEDIUM" | "HIGH";

type ProjectRow = {
  id: string;
  itemType: ItemType;
  parent?: string;
  name: string;
  isPublic?: boolean;
  status: ItemStatus;
  leadMaintainer?: string;
  maintainers: string[];
  openProjectUrl?: string;
  repoUrl?: string;
  matrixUrl?: string;
  latestReleaseTag?: string;
  latestReleaseUrl?: string;
  lastUpdated?: string;
  priority?: Priority;
};

type SortKey = keyof ProjectRow;
type SortDir = "asc" | "desc" | undefined;

const ITEM_TYPE_OPTIONS: ItemType[] = ["PROJECT", "TOOL"];
const STATUS_OPTIONS: ItemStatus[] = [
  "DEVELOPMENT",
  "ACTIVE",
  "PAUSED",
  "INACTIVE",
  "RESEARCH",
  "PRODUCTION",
];
const PRIORITY_OPTIONS: Priority[] = ["LOW", "MEDIUM", "HIGH"];

function classNames(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function Pill({ text, className }: { text: string; className?: string }) {
  return (
    <span
      className={classNames(
        "inline-flex items-center rounded-full px-2 py-1 text-xs font-medium",
        className,
      )}
    >
      {text}
    </span>
  );
}

function getStatusClasses(status: ItemStatus) {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "DEVELOPMENT":
      return "bg-sky-50 text-sky-700 ring-1 ring-sky-200";
    case "PAUSED":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    case "INACTIVE":
      return "bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200";
    case "RESEARCH":
      return "bg-violet-50 text-violet-700 ring-1 ring-violet-200";
    case "PRODUCTION":
      return "bg-green-50 text-green-700 ring-1 ring-green-200";
    default:
      return "bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200";
  }
}

function getTypeClasses(itemType: ItemType) {
  return itemType === "PROJECT"
    ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
    : "bg-fuchsia-50 text-fuchsia-700 ring-1 ring-fuchsia-200";
}

function getPriorityClasses(priority?: Priority) {
  switch (priority) {
    case "HIGH":
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
    case "MEDIUM":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    case "LOW":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    default:
      return "bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200";
  }
}

function getAvatarUrl(username?: string, host?: string, size: number = 48) {
  if (!username) return undefined;
  const clean = username.replace(/^@/, "");
  if (host && host.includes("gitlab.com")) {
    return `https://gitlab.com/${clean}.png?s=${size * 4}`;
  }
  return `https://avatars.githubusercontent.com/${clean}?s=${size * 4}`;
}

function safeUrl(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.toString();
  } catch {
    return undefined;
  }
}

function releaseUrl(repoUrl?: string, tag?: string) {
  if (!repoUrl || !tag) return undefined;
  try {
    const base = repoUrl.replace(/\/$/, "");
    const u = new URL(base);
    if (u.hostname.includes("github.com")) {
      return `${base}/releases/tag/${encodeURIComponent(tag)}`;
    }
    if (u.hostname.includes("gitlab.com")) {
      return `${base}/-/releases/${encodeURIComponent(tag)}`;
    }
  } catch {
    // ignore invalid URLs
  }
  return undefined;
}

function hostFromRepo(repoUrl?: string) {
  try {
    if (!repoUrl) return "github.com";
    const u = new URL(repoUrl);
    if (u.hostname.includes("gitlab.com")) return "gitlab.com";
    if (u.hostname.includes("github.com")) return "github.com";
  } catch {
    // ignore
  }
  return "github.com";
}

function Avatar({
  username,
  host,
  size = 20,
  className,
}: {
  username: string;
  host?: string;
  size?: number;
  className?: string;
}) {
  const src = getAvatarUrl(username, host, size * 4) || "/window.svg";
  return (
    <img
      src={src}
      alt={username}
      height={size}
      width={size}
      onError={(e) => {
        // Fallback to a local placeholder if the GitHub avatar fails
        (e.currentTarget as HTMLImageElement).src = "/window.svg";
      }}
      className={classNames("inline-block rounded-full ring-1 ring-zinc-200", className)}
    />
  );
}

function MaintainerChips({
  lead,
  others,
}: {
  lead?: string;
  others: string[];
}) {
  function normalizeUser(u: string) {
    return u.trim().replace(/^@/, "");
  }
  const cleanLead = lead ? normalizeUser(lead) : undefined;
  const seen = new Set<string>();
  const uniqueOthers = others.filter((u) => {
    const key = normalizeUser(u).toLowerCase();
    if (cleanLead && key === cleanLead.toLowerCase()) return false;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return (
    <div className="grid w-full grid-cols-2 items-start gap-2">
      {lead ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-50 px-2 py-1 text-xs ring-1 ring-zinc-200">
          <Avatar username={normalizeUser(lead)} />
          <span>@{normalizeUser(lead)}</span>
          <span className="text-[10px] text-zinc-500">Lead</span>
        </span>
      ) : null}
      {uniqueOthers.map((u, idx) => (
        <span
          key={`${normalizeUser(u).toLowerCase()}-${idx}`}
          className="inline-flex items-center gap-1 rounded-full bg-zinc-50 px-2 py-1 text-xs ring-1 ring-zinc-200"
        >
          <Avatar username={normalizeUser(u)} />
          <span>@{normalizeUser(u)}</span>
        </span>
      ))}
    </div>
  );
}

function MaintainersPopover({
  lead,
  others,
}: {
  lead?: string;
  others: string[];
}) {
  function parseProfile(input?: string) {
    if (!input) return undefined;
    const v = input.trim();
    try {
      const u = new URL(v);
      const segs = u.pathname.split("/").filter(Boolean);
      const username = (segs[segs.length - 1] || "").replace(/^@/, "");
      if (!username) return undefined;
      return { username, host: u.hostname, url: u.toString() };
    } catch {
      const username = v.replace(/^@/, "");
      const url = `https://github.com/${username}`;
      return { username, host: "github.com", url };
    }
  }
  const leadProfile = parseProfile(lead);
  const seen = new Set<string>();
  const uniqueOthers = others
    .map((o) => parseProfile(o))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .filter((p) => {
      const key = `${p.host}|${p.username}`.toLowerCase();
      if (leadProfile && key === `${leadProfile.host}|${leadProfile.username}`.toLowerCase()) return false;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const total = (leadProfile ? 1 : 0) + uniqueOthers.length;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  // Start off-screen to avoid initial flash before we compute position
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: -9999, left: -9999 });
  const POPOVER_WIDTH = 288; // w-72

  function calcPopoverPosition(): { top: number; left: number } {
    const r = btnRef.current?.getBoundingClientRect();
    const vw = window.innerWidth;
    if (!r) return { top: -9999, left: -9999 };
    let left = r.left;
    if (left + POPOVER_WIDTH + 8 > vw) {
      left = Math.max(8, vw - POPOVER_WIDTH - 8);
    }
    const top = r.bottom + 8;
    return { top: top + window.scrollY, left: left + window.scrollX };
  }

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    const updatePos = () => setPos(calcPopoverPosition());
    if (open) {
      // Ensure correct position on open and while scrolling/resizing
      updatePos();
      window.addEventListener("scroll", updatePos, true);
      window.addEventListener("resize", updatePos, true);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onEsc);
      if (open) {
        window.removeEventListener("scroll", updatePos, true);
        window.removeEventListener("resize", updatePos, true);
      }
    };
  }, [open]);
  if (!total) return <span className="text-zinc-400">—</span>;
  return (
    <div className="relative inline-block" ref={ref}>
      <button
        type="button"
        ref={btnRef}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ring-1 ring-zinc-300 hover:bg-zinc-100 hover:ring-zinc-400"
        onClick={() => {
          if (!open) {
            // Compute position before first paint to avoid top-left flicker
            setPos(calcPopoverPosition());
            setOpen(true);
          } else {
            setOpen(false);
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Show maintainers"
      >
        {total}
      </button>
      {open ? (
        <div
          className="fixed z-50 w-72 rounded-md border border-zinc-200 bg-white p-2 shadow-lg"
          style={{ top: `${pos.top}px`, left: `${pos.left}px` }}
        >
          <div className="max-h-72 overflow-auto">
            <ul className="space-y-2 text-sm">
              {leadProfile ? (
                <li className="flex items-center gap-2">
                  <Avatar username={leadProfile.username} host={leadProfile.host} />
                  <a
                    href={leadProfile.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-blue-600 hover:underline"
                  >
                    @{leadProfile.username}
                  </a>
                  <span className="ml-auto rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                    LEAD
                  </span>
                </li>
              ) : null}
              {uniqueOthers.map((p, idx) => {
                return (
                  <li key={`${p.host}|${p.username}-${idx}`} className="flex items-center gap-2">
                    <Avatar username={p.username} host={p.host} />
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-blue-600 hover:underline"
                    >
                      @{p.username}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function EditableSelect<T extends string>({
  value,
  options,
  getClassName,
  onChange,
}: {
  value: T;
  options: readonly T[];
  getClassName?: (v: T) => string | undefined;
  onChange: (next: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (wrapper.current && !wrapper.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);
  return (
    <div className="relative inline-block" ref={wrapper}>
      <button
        type="button"
        className={classNames(
          "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs",
          getClassName ? getClassName(value) : "ring-1 ring-zinc-200",
        )}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="font-medium">{value}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="size-4 text-zinc-500"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 011.08 1.04l-4.24 4.5a.75.75 0 01-1.08 0l-4.24-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      {open ? (
        <div className="absolute z-10 mt-1 w-44 overflow-hidden rounded-md border border-zinc-200 bg-white shadow">
          <ul className="max-h-60 overflow-auto py-1 text-sm">
            {options.map((opt) => (
              <li key={opt}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-2 py-1.5 hover:bg-zinc-50"
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                >
                  <span>{opt}</span>
                  <span
                    className={classNames(
                      "ml-2 inline-block rounded-full px-1.5 py-0.5 text-xs",
                      getClassName ? getClassName(opt) : undefined,
                    )}
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export default function ProjectTable() {
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<ItemType | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<ItemStatus | "ALL">("ALL");
  const [sortKey, setSortKey] = useState<SortKey | undefined>(undefined);
  const [sortDir, setSortDir] = useState<SortDir>(undefined);
  const [lockedKeys, setLockedKeys] = useState<SortKey[]>([]);
  const tableWrapperRef = useRef<HTMLDivElement | null>(null);
  const [colWidths, setColWidths] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/status.json", { cache: "no-store" });
        if (!res.ok) throw new Error(`Failed to load status.json (${res.status})`);
        const data = (await res.json()) as ProjectRow[];
        if (!cancelled) setRows(Array.isArray(data) ? data : []);
      } catch {
        if (!cancelled) setRows([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows
      .filter((r) => (typeFilter === "ALL" ? true : r.itemType === typeFilter))
      .filter((r) => (statusFilter === "ALL" ? true : r.status === statusFilter))
      .filter((r) => {
        if (!query) return true;
        return (
          r.name.toLowerCase().includes(query) ||
          (r.parent || "").toLowerCase().includes(query) ||
          (r.leadMaintainer || "").toLowerCase().includes(query) ||
          r.maintainers.some((m) => m.toLowerCase().includes(query)) ||
          (r.openProjectUrl || "").toLowerCase().includes(query) ||
          (r.repoUrl || "").toLowerCase().includes(query) ||
          (r.latestReleaseTag || "").toLowerCase().includes(query)
        );
      });
  }, [rows, search, typeFilter, statusFilter]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    if (!sortKey || !sortDir) return copy;
    copy.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      switch (sortKey) {
        case "itemType":
        case "status":
        case "name":
        case "parent":
        case "latestReleaseTag":
        case "matrixUrl":
        case "priority": {
          const av = (a[sortKey] || "").toString().toLowerCase();
          const bv = (b[sortKey] || "").toString().toLowerCase();
          return av.localeCompare(bv) * dir;
        }
        default:
          return 0;
      }
    });
    return copy;
  }, [filtered, sortDir, sortKey, rows]);

  const cycleSort = (key: SortKey, requested: "asc" | "desc") => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir(requested);
      return;
    }
    if (sortDir !== requested) {
      setSortDir(requested);
      return;
    }
    // third click resets
    setSortKey(undefined);
    setSortDir(undefined);
  };

  // Measure column left offsets for sticky lock
  const columns: Array<{ k: SortKey; w: string; label: string }> = [
    { k: "itemType", w: "w-28", label: "Type" },
    { k: "parent", w: "w-40", label: "Project" },
    { k: "name", w: "w-64", label: "Subproject" },
    { k: "status", w: "w-40", label: "Status" },
    { k: "priority", w: "w-28", label: "Priority" },
    { k: "openProjectUrl", w: "w-80", label: "Open Project" },
    { k: "repoUrl", w: "w-80", label: "Repository" },
    { k: "matrixUrl", w: "w-64", label: "Matrix" },
    { k: "leadMaintainer", w: "w-48", label: "Maintainers" },
    { k: "latestReleaseTag", w: "w-40", label: "Latest Release" },
  ];

  useEffect(() => {
    const wrapper = tableWrapperRef.current;
    if (!wrapper) return;
    const ths = wrapper.querySelectorAll<HTMLTableCellElement>("thead th");
    const widths: Record<string, number> = {};
    ths.forEach((th) => {
      const key = th.getAttribute("data-key");
      if (!key) return;
      widths[key] = th.offsetWidth;
    });
    setColWidths(widths);
    const onResize = () => {
      const ths2 = wrapper.querySelectorAll<HTMLTableCellElement>("thead th");
      const upd: Record<string, number> = {};
      ths2.forEach((th) => {
        const key = th.getAttribute("data-key");
        if (!key) return;
        upd[key] = th.offsetWidth;
      });
      setColWidths(upd);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [rows, search, typeFilter, statusFilter]);

  const columnOrder = useMemo(
    () => new Map<SortKey, number>(columns.map((c, idx) => [c.k, idx] as [SortKey, number])),
    [],
  );

  const lockedOrdered = useMemo(
    () => [...lockedKeys].sort((a, b) => (columnOrder.get(a)! - columnOrder.get(b)!)),
    [lockedKeys, columnOrder],
  );

  const lastLockedKey = useMemo(
    () => (lockedOrdered.length ? lockedOrdered[lockedOrdered.length - 1] : undefined),
    [lockedOrdered],
  );

  function getStickyLeft(key: SortKey) {
    const idx = lockedOrdered.indexOf(key);
    if (idx === -1) return undefined;
    let left = 0;
    for (let i = 0; i < idx; i++) {
      const k = lockedOrdered[i];
      left += colWidths[String(k)] || 0;
    }
    return left;
  }

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          className="min-w-[16rem] flex-1 rounded-md border border-zinc-200 bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-200"
          placeholder="Search project, subproject, maintainers, links..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex items-center gap-2">
          <EditableSelect<ItemType>
            value={typeFilter === "ALL" ? ("PROJECT" as ItemType) : typeFilter}
            options={["PROJECT", "TOOL"] as const}
            getClassName={(v) => getTypeClasses(v)}
            onChange={(v) => setTypeFilter((prev) => (prev === "ALL" && v === "PROJECT" ? "ALL" : v))}
          />
          <button
            type="button"
            className="text-xs text-zinc-600 hover:underline"
            onClick={() => setTypeFilter("ALL")}
          >
            Clear type
          </button>
        </div>
        <div className="flex items-center gap-2">
          <EditableSelect<ItemStatus>
            value={statusFilter === "ALL" ? ("ACTIVE" as ItemStatus) : statusFilter}
            options={STATUS_OPTIONS as readonly ItemStatus[]}
            getClassName={(v) => getStatusClasses(v)}
            onChange={(v) => setStatusFilter((prev) => (prev === "ALL" && v === "ACTIVE" ? "ALL" : v))}
          />
          <button
            type="button"
            className="text-xs text-zinc-600 hover:underline"
            onClick={() => setStatusFilter("ALL")}
          >
            Clear status
          </button>
        </div>
      </div>
      <div
        className="overflow-auto scrollbar-hide rounded-xl border border-zinc-200"
        ref={tableWrapperRef}
      >
        <table className="min-w-[1100px] w-full table-auto text-sm">
          <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-600 border-b border-zinc-200">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.label}
                  data-key={col.k}
                  className={classNames(
                    "px-4 py-3 whitespace-nowrap bg-zinc-50",
                    col.w,
                    (col.k === "latestReleaseTag" || col.k === "parent" || col.k === "name") && "text-center",
                    lockedOrdered.includes(col.k) && "sticky left-0 z-30",
                    lockedOrdered.includes(col.k) && col.k === lastLockedKey && "border-r border-zinc-200",
                  )}
                  style={
                    lockedOrdered.includes(col.k)
                      ? { left: `${getStickyLeft(col.k)}px`, width: `${colWidths[String(col.k)] || 0}px` }
                      : undefined
                  }
                >
                  <div
                    className={classNames(
                      "flex w-full items-center gap-2",
                      (col.k === "latestReleaseTag" || col.k === "parent" || col.k === "name")
                        ? "justify-center"
                        : "justify-between",
                    )}
                  >
                    <button
                      type="button"
                      className="relative font-medium group"
                      data-role="lock"
                      onClick={() =>
                        setLockedKeys((prev) =>
                          prev.includes(col.k) ? prev.filter((k) => k !== col.k) : [...prev, col.k],
                        )
                      }
                      title="Lock/Unlock column"
                    >
                      <span className="underline decoration-transparent group-hover:decoration-current">{col.label}</span>
					  {/*<span className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 translate-y-1 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                        lock
                      </span>*/}
                    </button>
                    {sortKey === col.k && sortDir ? (
                      <button
                        type="button"
                        data-role="sort"
                        className="rounded p-0.5 ring-1 ring-transparent hover:ring-zinc-300"
                        aria-label="Toggle sort"
                        onClick={(e) => {
                          e.stopPropagation();
                          cycleSort(col.k, sortDir === "asc" ? "desc" : "asc");
                        }}
                        title={sortDir === "asc" ? "Ascending (click to desc)" : "Descending (click to reset)"}
                      >
                        {sortDir === "asc" ? (
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" className="size-4" fill="currentColor">
                            <path d="M10 3l-4 5h3v9h2V8h3l-4-5z" />
                          </svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" className="size-4" fill="currentColor">
                            <path d="M10 17l4-5h-3V3h-2v9H6l4 5z" />
                          </svg>
                        )}
                      </button>
                    ) : null}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {sorted.map((r) => (
              <tr key={r.id} className="hover:bg-zinc-50/60">
                <td
                  className={classNames(
                    "px-3 py-2 align-middle bg-white",
                    lockedOrdered.includes("itemType") && "sticky left-0 z-30",
                    lockedOrdered.includes("itemType") && lastLockedKey === "itemType" && "border-r border-zinc-200",
                  )}
                  style={
                    lockedOrdered.includes("itemType")
                      ? { left: `${getStickyLeft("itemType") || 0}px`, width: `${colWidths["itemType"] || 0}px` }
                      : undefined
                  }
                >
                  <Pill text={r.itemType} className={classNames("ring-1", getTypeClasses(r.itemType))} />
                </td>
                <td
                  className={classNames(
                    "px-3 py-2 whitespace-nowrap align-middle bg-white text-center",
                    lockedOrdered.includes("parent") && "sticky left-0 z-30",
                    lockedOrdered.includes("parent") && lastLockedKey === "parent" && "border-r border-zinc-200",
                  )}
                  style={
                    lockedOrdered.includes("parent")
                      ? { left: `${getStickyLeft("parent") || 0}px`, width: `${colWidths["parent"] || 0}px` }
                      : undefined
                  }
                >
                  <span className={classNames("truncate", !r.parent && "text-zinc-400")}>{r.parent || "—"}</span>
                </td>
                <td
                  className={classNames(
                    "px-3 py-2 whitespace-nowrap align-middle bg-white text-center",
                    lockedOrdered.includes("name") && "sticky left-0 z-30",
                    lockedOrdered.includes("name") && lastLockedKey === "name" && "border-r border-zinc-200",
                  )}
                  style={
                    lockedOrdered.includes("name")
                      ? { left: `${getStickyLeft("name") || 0}px`, width: `${colWidths["name"] || 0}px` }
                      : undefined
                  }
                >
                  <span className="truncate">{r.name}</span>
                </td>
                <td
                  className={classNames(
                    "px-3 py-2 align-middle bg-white",
                    lockedOrdered.includes("status") && "sticky left-0 z-30",
                    lockedOrdered.includes("status") && lastLockedKey === "status" && "border-r border-zinc-200",
                  )}
                  style={
                    lockedOrdered.includes("status")
                      ? { left: `${getStickyLeft("status") || 0}px`, width: `${colWidths["status"] || 0}px` }
                      : undefined
                  }
                >
                  <Pill text={r.status} className={classNames("ring-1", getStatusClasses(r.status))} />
                </td>
                <td
                  className={classNames(
                    "px-3 py-2 align-middle bg-white",
                    lockedOrdered.includes("priority") && "sticky left-0 z-30",
                    lockedOrdered.includes("priority") && lastLockedKey === "priority" && "border-r border-zinc-200",
                  )}
                  style={
                    lockedOrdered.includes("priority")
                      ? { left: `${getStickyLeft("priority") || 0}px`, width: `${colWidths["priority"] || 0}px` }
                      : undefined
                  }
                >
                  <Pill
                    text={r.priority || "LOW"}
                    className={classNames("ring-1", getPriorityClasses(r.priority))}
                  />
                </td>
                <td className="px-3 py-2 align-middle whitespace-nowrap bg-white">
                  {safeUrl(r.openProjectUrl) ? (
                    <a
                      href={r.openProjectUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block max-w-[22rem] truncate text-blue-600 hover:underline"
                    >
                      {r.openProjectUrl}
                    </a>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>
                <td className="px-3 py-2 align-middle whitespace-nowrap bg-white">
                  {safeUrl(r.repoUrl) ? (
                    <a
                      href={r.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block max-w-[22rem] truncate text-blue-600 hover:underline"
                    >
                      {r.repoUrl}
                    </a>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>
                <td className="px-3 py-2 align-middle whitespace-nowrap bg-white">
                  {safeUrl(r.matrixUrl) ? (
                    <a
                      href={r.matrixUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block max-w-[18rem] truncate text-blue-600 hover:underline"
                    >
                      {r.matrixUrl}
                    </a>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>
                <td className="px-3 py-2 whitespace-nowrap text-center align-middle bg-white">
                  <MaintainersPopover
                    lead={r.leadMaintainer}
                    others={r.maintainers}
                  />
                </td>
                <td className="px-3 py-2 whitespace-nowrap text-center align-middle bg-white">
                  {r.latestReleaseTag ? (
                    (() => {
                      const href = r.latestReleaseUrl || releaseUrl(r.repoUrl, r.latestReleaseTag);
                      return href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          {r.latestReleaseTag}
                        </a>
                      ) : (
                        <span>{r.latestReleaseTag}</span>
                      );
                    })()
                  ) : (
                    <span className="text-zinc-400">—</span>
                  )}
                </td>
              </tr>
            ))}
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-10 text-center text-sm text-zinc-500">
                  No items match your filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

