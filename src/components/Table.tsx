/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from "lucide-react";
import { PAGE_SIZE_OPTIONS } from "../hooks/usePagination";
import type { ListSort } from "../lib/listQuery";

type ColumnWidth =
  "compact" | "small" | "medium" | "large" | "wide" | "fluid" | number | string;

type Column<T, K extends keyof T = keyof T> = {
  key: K;
  label: string;
  sortable?: boolean;
  width?: ColumnWidth;
  align?: "left" | "center" | "right";
  render?: (value: T[K], row: T) => React.ReactNode;
  wrap?: boolean;
  /** A choice list in the column header. The caller applies it to the query. */
  filter?: ColumnFilter;
};

export type ColumnFilter = {
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  /** Names the choice that filters nothing. */
  allLabel?: string;
};

/**
 * Distributes over T's keys so each column literal infers its own K, and
 * `render` receives that single field's type. Plain `Column<T>` would widen the
 * value to a union of every field type, which pushes the narrowing back onto
 * every caller.
 */
type AnyColumn<T> = { [K in keyof T]-?: Column<T, K> }[keyof T];

// ISO 8601 date-times only. A looser check would hand arbitrary strings to
// Date.parse, which accepts things like "Login" in some engines.
const ISO_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * Compare two cell values by what they are rather than by their text.
 *
 * Everything was previously stringified and compared with localeCompare, so
 * numeric columns ordered 1, 10, 100, 2, and dates only happened to sort when
 * they were already zero-padded ISO strings.
 */
function compareValues(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }

  if (typeof a === "boolean" && typeof b === "boolean") {
    return Number(a) - Number(b);
  }

  if (a instanceof Date && b instanceof Date) {
    return a.getTime() - b.getTime();
  }

  if (
    typeof a === "string" &&
    typeof b === "string" &&
    ISO_DATE_TIME.test(a) &&
    ISO_DATE_TIME.test(b)
  ) {
    return new Date(a).getTime() - new Date(b).getTime();
  }

  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

type RowAction<T> = {
  icon: React.ComponentType<{ size?: number }>;
  onClick: (row: T) => void;
  label?: string;
  variant?: "default" | "danger";
  /** Leaves the action off a row it can never apply to. */
  hidden?: (row: T) => boolean;
};

type BulkAction<T> = {
  label: string;
  onClick: (rows: T[]) => void;
  variant?: "default" | "danger";
};

const COLUMN_WIDTHS = {
  compact: { minWidth: 72, track: "minmax(72px, 0.35fr)" },
  small: { minWidth: 104, track: "minmax(104px, 0.55fr)" },
  medium: { minWidth: 136, track: "minmax(136px, 0.8fr)" },
  large: { minWidth: 176, track: "minmax(176px, 1.1fr)" },
  wide: { minWidth: 220, track: "minmax(220px, 1.35fr)" },
  fluid: { minWidth: 144, track: "minmax(144px, 1fr)" },
} satisfies Record<
  string,
  {
    minWidth: number;
    track: string;
  }
>;

const defaultColumnWidth = COLUMN_WIDTHS.fluid;

function getColumnTrack<T>(column: Column<T>) {
  if (typeof column.width === "number") {
    return `${column.width}px`;
  }

  if (column.width && column.width in COLUMN_WIDTHS) {
    return COLUMN_WIDTHS[column.width as keyof typeof COLUMN_WIDTHS].track;
  }

  return column.width ?? defaultColumnWidth.track;
}

function getColumnMinWidth<T>(column: Column<T>) {
  if (typeof column.width === "number") {
    return column.width;
  }

  if (column.width && column.width in COLUMN_WIDTHS) {
    return COLUMN_WIDTHS[column.width as keyof typeof COLUMN_WIDTHS].minWidth;
  }

  return defaultColumnWidth.minWidth;
}

function getAlignmentClass(align: Column<Record<string, unknown>>["align"]) {
  if (align === "right") {
    return "justify-end text-right";
  }

  if (align === "center") {
    return "justify-center text-center";
  }

  return "justify-start text-left";
}

/**
 * Stable identity for a row. Falls back to the index only when the row has no
 * usable id, which is safe for display but not for selection, so pass `rowKey`
 * explicitly on any table that offers bulk actions over id-less rows.
 */
function defaultRowKey(row: Record<string, unknown>, index: number): string {
  const id = row.id;

  return typeof id === "string" || typeof id === "number"
    ? String(id)
    : String(index);
}

export default function Table<T extends Record<string, unknown>>({
  columns,
  data,
  selectable = false,
  actions = [],
  bulkActions = [],
  emptyTitle = "Nothing to show",
  emptyDescription = "This view does not have any rows yet.",
  total,
  rangeCount,
  limit = 20,
  offset = 0,
  onPageChange,
  rowKey,
  label = "Results",
  rowLabel,
  sort,
  onSortChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  onPageSizeChange,
}: {
  columns: AnyColumn<T>[];
  data: T[];
  selectable?: boolean;
  actions?: RowAction<T>[];
  bulkActions?: BulkAction<T>[];
  emptyTitle?: string;
  emptyDescription?: string;
  total?: number;
  /**
   * How many rows of the result set the current page actually spans, when the
   * caller hands over a narrowed subset of that page. Without it the footer
   * range would shrink to the number of rows rendered and misreport where the
   * page sits in the result set.
   */
  rangeCount?: number;
  limit?: number;
  offset?: number;
  onPageChange?: (offset: number) => void;
  rowKey?: (row: T) => string;
  /** Names the table for assistive technology. */
  label?: string;
  /** Names a row's select checkbox. Defaults to its position. */
  rowLabel?: (row: T, index: number) => string;
  /**
   * The sort the server applied. Pass it with `onSortChange` when the endpoint
   * orders the whole result set; without them a sort covers the loaded rows.
   */
  sort?: ListSort | null;
  onSortChange?: (sort: ListSort) => void;
  pageSizeOptions?: number[];
  onPageSizeChange?: (limit: number) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [localSort, setLocalSort] = useState<ListSort | null>(null);
  const pageSizeId = useId();
  const sortsOnServer = onSortChange !== undefined;
  const activeSort = sortsOnServer ? sort : localSort;
  const sortKey = activeSort?.key ?? null;
  const direction = activeSort?.order ?? "asc";
  const [scrollState, setScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
  });

  const headerCheckboxRef = useRef<HTMLInputElement | null>(null);
  const scrollRegionRef = useRef<HTMLDivElement | null>(null);

  // Selection is keyed by row identity, never by position. Indices are reused
  // when the page, sort order, or filter changes, which would silently point a
  // bulk action at whichever row now sits at that index.
  const keyByRow = useMemo(() => {
    const keys = new Map<T, string>();

    data.forEach((row, index) => {
      keys.set(row, rowKey ? rowKey(row) : defaultRowKey(row, index));
    });

    return keys;
  }, [data, rowKey]);

  // Keys left over from a previous page are ignored rather than resolved, so a
  // stale selection can never address a row the operator did not pick.
  const selectedKeys = useMemo(() => {
    const visible = new Set(keyByRow.values());

    return new Set([...selected].filter((key) => visible.has(key)));
  }, [selected, keyByRow]);

  const toggleSelect = (key: string) => {
    const next = new Set(selectedKeys);

    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }

    setSelected(next);
  };

  const toggleAll = () => {
    if (selectedKeys.size === data.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(keyByRow.values()));
    }
  };

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate =
        selectedKeys.size > 0 && selectedKeys.size < data.length;
    }
  }, [selectedKeys, data.length]);

  const handleSort = (key: keyof T) => {
    const next: ListSort = {
      key: String(key),
      order: sortKey === key && direction === "asc" ? "desc" : "asc",
    };

    if (onSortChange) {
      onSortChange(next);
    } else {
      setLocalSort(next);
    }
  };

  const sortedData = [...data].sort((a, b) => {
    if (!sortKey || sortsOnServer) return 0;

    const valA = a[sortKey];
    const valB = b[sortKey];

    // Nulls sink regardless of direction, so an empty cell never displaces a
    // real value at the top of the list.
    if (valA == null && valB == null) return 0;
    if (valA == null) return 1;
    if (valB == null) return -1;

    const result = compareValues(valA, valB);

    return direction === "asc" ? result : -result;
  });

  const updateScrollState = useCallback(() => {
    const scrollRegion = scrollRegionRef.current;

    if (!scrollRegion) return;

    const maxScrollLeft = scrollRegion.scrollWidth - scrollRegion.clientWidth;
    const canScrollLeft = scrollRegion.scrollLeft > 1;
    const canScrollRight =
      maxScrollLeft > 1 && scrollRegion.scrollLeft < maxScrollLeft - 1;

    setScrollState((current) =>
      current.canScrollLeft === canScrollLeft &&
      current.canScrollRight === canScrollRight
        ? current
        : { canScrollLeft, canScrollRight },
    );
  }, []);

  const tableGapWidth = 12;
  const tableInlinePadding = 32;
  const tableColumnCount =
    columns.length + (selectable ? 1 : 0) + (actions.length ? 1 : 0);
  const actionColumnWidth = actions.length
    ? Math.max(64, actions.length * 32 + 16)
    : 0;
  const gridTemplate = [
    ...(selectable ? ["40px"] : []),
    ...columns.map((column) => getColumnTrack(column)),
    ...(actions.length ? [`${actionColumnWidth}px`] : []),
  ].join(" ");
  const tableMinWidth = `${
    (selectable ? 40 : 0) +
    columns.reduce((totalWidth, column) => {
      return totalWidth + getColumnMinWidth(column);
    }, 0) +
    actionColumnWidth +
    Math.max(tableColumnCount - 1, 0) * tableGapWidth +
    tableInlinePadding
  }px`;

  useEffect(() => {
    const scrollRegion = scrollRegionRef.current;

    if (!scrollRegion) return;

    updateScrollState();
    scrollRegion.addEventListener("scroll", updateScrollState, {
      passive: true,
    });
    window.addEventListener("resize", updateScrollState);

    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(updateScrollState);

    resizeObserver?.observe(scrollRegion);
    if (scrollRegion.firstElementChild) {
      resizeObserver?.observe(scrollRegion.firstElementChild);
    }

    return () => {
      scrollRegion.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      resizeObserver?.disconnect();
    };
  }, [tableMinWidth, updateScrollState]);

  const selectedRows: T[] = sortedData.filter((row) => {
    const key = keyByRow.get(row);
    return key !== undefined && selectedKeys.has(key);
  });
  const hasRows = sortedData.length > 0;
  const displayTotal = total ?? sortedData.length;
  const isPaginated = total !== undefined && total > sortedData.length;
  const pageSpan = rangeCount ?? sortedData.length;
  const rangeStart = pageSpan > 0 ? offset + 1 : 0;
  const rangeEnd = pageSpan > 0 ? offset + pageSpan : 0;

  return (
    <div className="overflow-hidden rounded-2xl border border-subtle bg-surface shadow-[0_1px_0_rgba(255,255,255,0.35)_inset]">
      {selectedKeys.size > 0 && bulkActions.length > 0 && (
        <div className="flex flex-col gap-3 border-b border-subtle bg-surface-alt px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-muted">
            {selectedKeys.size} selected for bulk action
          </div>

          <div className="flex flex-wrap gap-2">
            {bulkActions.map((action, i) => (
              <button
                key={i}
                onClick={() => action.onClick(selectedRows)}
                className={clsx(
                  "rounded-md px-3 py-1 text-sm transition",
                  action.variant === "danger"
                    ? "text-[var(--highlight)] hover:bg-[color:var(--highlight)]/10"
                    : "hover:bg-surface",
                )}
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="border-b border-subtle bg-[linear-gradient(180deg,color-mix(in_srgb,var(--surface-alt)_72%,transparent),transparent)] px-4 py-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted">
              Results
            </div>
            <div className="text-sm text-primary">
              {displayTotal} total {displayTotal === 1 ? "row" : "rows"}
            </div>
          </div>

          {sortKey && (
            <div className="rounded-full border border-subtle bg-surface px-3 py-1 text-xs text-muted">
              {`Sorted by ${columns.find((column) => column.key === sortKey)?.label ?? sortKey} ${direction}`}
              {/* The sort only ever covers the rows the table holds. Saying so
                  keeps the indicator from implying the whole result set is
                  ordered when it is not. */}
              {isPaginated && !sortsOnServer && " (this page only)"}
            </div>
          )}
        </div>
      </div>

      <div className="relative">
        <div
          ref={scrollRegionRef}
          className="overflow-x-auto"
          role="region"
          aria-label={`${label} content`}
          // Read-only tables contain no focusable cells, so without this the
          // horizontally scrolled columns are unreachable by keyboard.
          tabIndex={0}
        >
          <div
            className="min-w-full"
            role="table"
            aria-label={label}
            aria-colcount={tableColumnCount}
            aria-rowcount={displayTotal}
            style={{
              minWidth: tableMinWidth,
            }}
          >
            <div
              role="row"
              className="grid w-full items-center gap-3 border-b border-subtle bg-surface px-4 py-3 text-xs uppercase tracking-[0.18em] text-subtle"
              style={{
                gridTemplateColumns: gridTemplate,
              }}
            >
              {selectable && (
                <span role="columnheader">
                  <input
                    ref={headerCheckboxRef}
                    type="checkbox"
                    aria-label="Select all rows"
                    checked={
                      selectedKeys.size === data.length && data.length > 0
                    }
                    onChange={toggleAll}
                    className="accent-[var(--primary)]"
                  />
                </span>
              )}

              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                const SortIcon = !isSorted
                  ? ArrowUpDown
                  : direction === "asc"
                    ? ArrowUp
                    : ArrowDown;

                return (
                  <div
                    key={String(col.key)}
                    role="columnheader"
                    // Only the sorted column reports a direction; the rest
                    // advertise that sorting is available.
                    aria-sort={
                      !col.sortable
                        ? undefined
                        : isSorted
                          ? direction === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                    }
                    aria-label={col.filter ? col.label : undefined}
                    className="min-w-0 space-y-2 self-start"
                  >
                    <div
                      className={clsx(
                        "flex min-w-0 items-center gap-1",
                        getAlignmentClass(col.align),
                      )}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className="flex min-w-0 items-center gap-1 transition hover:text-primary"
                        >
                          <span className={clsx(!col.wrap && "truncate")}>
                            {col.label}
                          </span>
                          <SortIcon size={12} />
                        </button>
                      ) : (
                        // Not a button: a non-sortable header used to be a tab
                        // stop that did nothing when activated.
                        <span className={clsx(!col.wrap && "truncate")}>
                          {col.label}
                        </span>
                      )}
                    </div>
                    {col.filter && (
                      <select
                        aria-label={`Filter by ${col.label}`}
                        value={col.filter.value}
                        onChange={(event) =>
                          col.filter?.onChange(event.target.value)
                        }
                        className={clsx(
                          "w-full rounded-md border bg-surface-alt px-2 py-1 text-xs normal-case tracking-normal text-primary outline-none transition focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]",
                          col.filter.value
                            ? "border-[var(--primary)]"
                            : "border-subtle",
                        )}
                      >
                        <option value="">{col.filter.allLabel ?? "All"}</option>
                        {col.filter.options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}

              {actions.length > 0 && (
                <div
                  role="columnheader"
                  className="sticky right-0 z-40 self-stretch bg-surface text-right shadow-[-18px_0_24px_-24px_rgba(15,23,42,0.9)]"
                >
                  Actions
                </div>
              )}
            </div>

            {hasRows && (
              <div
                role="rowgroup"
                className="divide-y divide-[color:var(--border)]/70"
              >
                {sortedData.map((row, i) => {
                  const key = keyByRow.get(row) ?? String(i);
                  const isSelected = selectedKeys.has(key);

                  return (
                    <div
                      key={key}
                      role="row"
                      className={clsx(
                        "grid w-full items-center gap-3 px-4 py-3 transition-all",
                        // Tints are mixed into the surface, not translucent, so
                        // the pinned cell that inherits them stays opaque. The
                        // unlayered .bg-surface class would override them.
                        isSelected
                          ? "bg-[color-mix(in_srgb,var(--accent-soft)_40%,var(--surface))] ring-1 ring-inset ring-[var(--primary)] hover:bg-[color-mix(in_srgb,var(--accent-soft)_70%,var(--surface))]"
                          : "bg-[var(--surface)] hover:bg-[color-mix(in_srgb,var(--surface-alt)_45%,var(--surface))]",
                      )}
                      style={{
                        gridTemplateColumns: gridTemplate,
                      }}
                    >
                      {selectable && (
                        <span role="cell">
                          <input
                            type="checkbox"
                            aria-label={`Select ${
                              rowLabel ? rowLabel(row, i) : `row ${i + 1}`
                            }`}
                            checked={isSelected}
                            onChange={() => toggleSelect(key)}
                            className="accent-[var(--primary)]"
                          />
                        </span>
                      )}

                      {columns.map((col) => (
                        <div
                          key={String(col.key)}
                          role="cell"
                          className={clsx(
                            "min-w-0 text-sm text-primary",
                            getAlignmentClass(col.align),
                            col.wrap
                              ? "whitespace-normal break-words leading-5"
                              : "truncate",
                          )}
                        >
                          {col.render
                            ? col.render(row[col.key], row)
                            : (row[col.key] as React.ReactNode)}
                        </div>
                      ))}

                      {actions.length > 0 && (
                        <div
                          role="cell"
                          className="sticky right-0 z-30 flex items-center justify-end gap-2 self-stretch bg-inherit shadow-[-18px_0_24px_-24px_rgba(15,23,42,0.9)]"
                        >
                          {actions.map((action, idx) => {
                            const Icon = action.icon;

                            if (action.hidden?.(row)) return null;

                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => action.onClick(row)}
                                title={action.label}
                                aria-label={
                                  action.label
                                    ? `${action.label} ${
                                        rowLabel
                                          ? rowLabel(row, i)
                                          : `row ${i + 1}`
                                      }`
                                    : undefined
                                }
                                className={clsx(
                                  "rounded-md p-1.5 transition",
                                  action.variant === "danger"
                                    ? "text-[var(--highlight)] hover:bg-[color:var(--highlight)]/10"
                                    : "text-muted hover:bg-surface-alt hover:text-primary",
                                )}
                              >
                                <Icon size={16} />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div
          aria-hidden="true"
          className={clsx(
            "pointer-events-none absolute inset-y-0 left-0 z-20 w-8 bg-gradient-to-r from-[color:var(--surface)] to-transparent transition-opacity",
            scrollState.canScrollLeft ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          aria-hidden="true"
          className={clsx(
            "pointer-events-none absolute inset-y-0 right-0 z-20 w-8 bg-gradient-to-l from-[color:var(--surface)] to-transparent transition-opacity",
            // The pinned actions column marks this edge with its own shadow, and
            // the fade would leave pale patches around it on a tinted row.
            scrollState.canScrollRight && actions.length === 0
              ? "opacity-100"
              : "opacity-0",
          )}
        />
      </div>

      {!hasRows && (
        <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div className="rounded-full border border-subtle bg-surface-alt p-3 text-muted">
            <Inbox size={20} />
          </div>

          <div className="space-y-1">
            <div className="text-sm font-medium text-primary">{emptyTitle}</div>
            <div className="max-w-md text-sm text-muted">
              {emptyDescription}
            </div>
          </div>
        </div>
      )}

      {total !== undefined && onPageChange && (
        <div className="flex flex-col gap-3 border-t border-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <span>
              Showing {rangeStart}-{rangeEnd} of {total}
            </span>

            {onPageSizeChange && (
              <span className="flex items-center gap-2">
                <label htmlFor={pageSizeId}>Rows per page</label>
                <select
                  id={pageSizeId}
                  value={limit}
                  onChange={(event) =>
                    onPageSizeChange(Number(event.target.value))
                  }
                  className="rounded-md border border-subtle bg-surface-alt px-2 py-1 text-sm text-primary outline-none transition focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]"
                >
                  {pageSizeOptions.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </span>
            )}
          </div>

          <div className="flex gap-2 self-start sm:self-auto">
            <button
              disabled={offset === 0}
              onClick={() => onPageChange(Math.max(0, offset - limit))}
              className="btn btn-secondary disabled:opacity-40"
            >
              Prev
            </button>

            <button
              disabled={offset + limit >= total}
              onClick={() => onPageChange(offset + limit)}
              className="btn btn-secondary disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
