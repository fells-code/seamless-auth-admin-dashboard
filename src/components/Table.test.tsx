/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Pencil } from "lucide-react";
import Table from "./Table";

type TestRow = {
  name: string;
  role: string;
};

const columns = [
  { key: "name", label: "Name", sortable: true },
  { key: "role", label: "Role" },
] satisfies {
  key: keyof TestRow;
  label: string;
  sortable?: boolean;
}[];

const rows: TestRow[] = [
  { name: "Charlie", role: "Viewer" },
  { name: "Alice", role: "Admin" },
];

describe("Table", () => {
  it("renders empty states", () => {
    render(
      <Table<TestRow>
        columns={columns}
        data={[]}
        emptyTitle="No users"
        emptyDescription="Create a user to populate this table."
      />,
    );

    expect(screen.getByText("No users")).toBeInTheDocument();
    expect(
      screen.getByText("Create a user to populate this table."),
    ).toBeInTheDocument();
    expect(screen.getByText("0 total rows")).toBeInTheDocument();
  });

  it("sorts rows when a sortable header is clicked", async () => {
    const user = userEvent.setup();

    render(<Table<TestRow> columns={columns} data={rows} />);

    await user.click(screen.getByRole("button", { name: /Name/i }));

    expect(
      screen.getAllByText(/Alice|Charlie/).map((cell) => cell.textContent),
    ).toEqual(["Alice", "Charlie"]);
    expect(screen.getByText("Sorted by Name asc")).toBeInTheDocument();
  });

  it("keeps column headers and rows in the same horizontal scroll region", () => {
    render(<Table<TestRow> columns={columns} data={rows} />);

    const region = screen.getByRole("region", { name: "Results content" });
    const headerGrid = within(region)
      .getByRole("columnheader", { name: /Name/i })
      .closest(".grid") as HTMLElement;
    const rowGrid = within(region)
      .getByText("Charlie")
      .closest(".grid") as HTMLElement;

    expect(region).toContainElement(rowGrid);
    expect(headerGrid.parentElement).toContainElement(rowGrid);
    expect(headerGrid.style.gridTemplateColumns).toBe(
      rowGrid.style.gridTemplateColumns,
    );
    expect(headerGrid.parentElement).toHaveStyle({ minWidth: "332px" });
  });

  it("supports compact column widths, wrapped cells, and sticky actions", () => {
    render(
      <Table<TestRow>
        columns={[
          { key: "name", label: "Name", width: "wide", wrap: true },
          { key: "role", label: "Role", width: "compact", align: "right" },
        ]}
        data={rows}
        actions={[
          {
            icon: Pencil,
            label: "Edit row",
            onClick: vi.fn(),
          },
        ]}
      />,
    );

    const region = screen.getByRole("region", { name: "Results content" });
    const headerGrid = within(region)
      .getByRole("columnheader", { name: "Name" })
      .closest(".grid") as HTMLElement;
    const wrappedCell = within(region).getByText("Charlie").closest("div");
    const alignedCell = within(region).getByText("Viewer").closest("div");
    const headerActions = within(region).getByText("Actions");
    const rowAction = within(region)
      .getAllByRole("button", { name: /^Edit row/ })[0]
      .closest("div");

    expect(headerGrid.style.gridTemplateColumns).toBe(
      "minmax(220px, 1.35fr) minmax(72px, 0.35fr) 64px",
    );
    expect(headerGrid.parentElement).toHaveStyle({ minWidth: "412px" });
    expect(wrappedCell).toHaveClass("whitespace-normal");
    expect(alignedCell).toHaveClass("text-right");
    expect(headerActions).toHaveClass("sticky", "right-0");
    expect(rowAction).toHaveClass("sticky", "right-0");
  });

  it("invokes row actions and pagination callbacks", async () => {
    const onEdit = vi.fn();
    const onPageChange = vi.fn();
    const user = userEvent.setup();

    render(
      <Table<TestRow>
        columns={columns}
        data={rows}
        total={40}
        limit={20}
        offset={0}
        onPageChange={onPageChange}
        actions={[
          {
            icon: Pencil,
            label: "Edit row",
            onClick: onEdit,
          },
        ]}
      />,
    );

    await user.click(screen.getAllByRole("button", { name: /^Edit row/ })[0]);
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(onEdit).toHaveBeenCalledWith(rows[0]);
    expect(onPageChange).toHaveBeenCalledWith(20);
  });

  it("keeps a bulk action pointed at the row that was selected across pages", async () => {
    const user = userEvent.setup();
    const onBulk = vi.fn();

    type IdRow = { id: string; name: string };
    const pageOne: IdRow[] = [
      { id: "session_a", name: "A" },
      { id: "session_b", name: "B" },
    ];
    const pageTwo: IdRow[] = [
      { id: "session_c", name: "C" },
      { id: "session_d", name: "D" },
    ];

    const { rerender } = render(
      <Table
        columns={[{ key: "name", label: "Name" }]}
        data={pageOne}
        selectable
        bulkActions={[{ label: "Revoke Selected", onClick: onBulk }]}
      />,
    );

    // Select the first row on page one.
    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[1]);
    expect(screen.getByText("1 selected for bulk action")).toBeInTheDocument();

    // Page to a completely different set of rows.
    rerender(
      <Table
        columns={[{ key: "name", label: "Name" }]}
        data={pageTwo}
        selectable
        bulkActions={[{ label: "Revoke Selected", onClick: onBulk }]}
      />,
    );

    // The stale selection must not resolve to whatever now sits at that index.
    expect(
      screen.queryByText(/selected for bulk action/),
    ).not.toBeInTheDocument();
  });

  it("tracks the selected row through a re-sort", async () => {
    const user = userEvent.setup();
    const onBulk = vi.fn();

    type IdRow = { id: string; name: string };
    const data: IdRow[] = [
      { id: "row_charlie", name: "Charlie" },
      { id: "row_alice", name: "Alice" },
    ];

    render(
      <Table
        columns={[{ key: "name", label: "Name", sortable: true }]}
        data={data}
        selectable
        bulkActions={[{ label: "Revoke Selected", onClick: onBulk }]}
      />,
    );

    // Select Charlie, which renders first before sorting.
    await user.click(screen.getAllByRole("checkbox")[1]);

    // Sorting reorders the rows underneath the selection.
    await user.click(screen.getByRole("button", { name: /name/i }));
    await user.click(screen.getByRole("button", { name: "Revoke Selected" }));

    expect(onBulk).toHaveBeenCalledWith([
      { id: "row_charlie", name: "Charlie" },
    ]);
  });

  it("exposes table semantics to assistive technology", () => {
    render(<Table<TestRow> columns={columns} data={rows} label="Users" />);

    const table = screen.getByRole("table", { name: "Users" });
    expect(table).toHaveAttribute("aria-colcount", "2");

    // Header cells, not a run of undifferentiated text.
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
    expect(screen.getAllByRole("row")).toHaveLength(rows.length + 1);
    expect(screen.getAllByRole("cell")).toHaveLength(rows.length * 2);
  });

  it("reports sort state on the sorted column", async () => {
    const user = userEvent.setup();
    render(<Table<TestRow> columns={columns} data={rows} />);

    const nameHeader = screen.getByRole("columnheader", { name: /Name/i });
    // Sortable but not yet sorted.
    expect(nameHeader).toHaveAttribute("aria-sort", "none");

    await user.click(screen.getByRole("button", { name: /Name/i }));
    expect(nameHeader).toHaveAttribute("aria-sort", "ascending");

    await user.click(screen.getByRole("button", { name: /Name/i }));
    expect(nameHeader).toHaveAttribute("aria-sort", "descending");
  });

  it("does not make a non-sortable header a focusable control", () => {
    render(<Table<TestRow> columns={columns} data={rows} />);

    // "Role" is not sortable, so it must not be a tab stop that does nothing.
    const roleHeader = screen.getByRole("columnheader", { name: "Role" });
    expect(roleHeader).not.toHaveAttribute("aria-sort");
    expect(within(roleHeader).queryByRole("button")).toBeNull();
  });

  it("names the selection checkboxes", () => {
    render(
      <Table<TestRow>
        columns={columns}
        data={rows}
        selectable
        rowLabel={(row) => row.name}
      />,
    );

    expect(
      screen.getByRole("checkbox", { name: "Select all rows" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Select Charlie" }),
    ).toBeInTheDocument();
  });

  it("keeps the scroll region reachable by keyboard", () => {
    render(<Table<TestRow> columns={columns} data={rows} />);

    // Read-only tables have no focusable cells, so the region itself must be
    // focusable or the right-hand columns cannot be scrolled to.
    expect(
      screen.getByRole("region", { name: "Results content" }),
    ).toHaveAttribute("tabindex", "0");
  });

  it("orders a numeric column by value, not as text", async () => {
    type NumericRow = { name: string; failures: number };
    const user = userEvent.setup();

    render(
      <Table<NumericRow>
        label="Numeric"
        data={[
          { name: "a", failures: 2 },
          { name: "b", failures: 100 },
          { name: "c", failures: 10 },
        ]}
        columns={[
          { key: "name", label: "Name" },
          { key: "failures", label: "Failures", sortable: true },
        ]}
      />,
    );

    await user.click(screen.getByRole("button", { name: /failures/i }));

    // Lexicographic comparison ordered these 10, 100, 2.
    const cells = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[1]?.textContent);

    expect(cells).toEqual(["2", "10", "100"]);
  });

  it("orders an ISO date column chronologically", async () => {
    type DatedRow = { name: string; seen: string };
    const user = userEvent.setup();

    render(
      <Table<DatedRow>
        label="Dated"
        data={[
          { name: "a", seen: "2026-07-20T10:00:00.000Z" },
          { name: "b", seen: "2026-01-02T10:00:00.000Z" },
          { name: "c", seen: "2026-03-05T10:00:00.000Z" },
        ]}
        columns={[
          { key: "name", label: "Name" },
          { key: "seen", label: "Seen", sortable: true },
        ]}
      />,
    );

    await user.click(screen.getByRole("button", { name: /seen/i }));

    const names = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0]?.textContent);

    expect(names).toEqual(["b", "c", "a"]);
  });

  it("says the sort covers only the current page when paginated", async () => {
    const user = userEvent.setup();

    render(
      <Table<TestRow>
        label="Paged"
        data={rows}
        columns={columns}
        total={40}
        limit={2}
        offset={0}
        onPageChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /name/i }));

    // The indicator previously implied the whole result set was ordered.
    expect(
      screen.getByText("Sorted by Name asc (this page only)"),
    ).toBeInTheDocument();
  });

  it("does not qualify the sort when every row is present", async () => {
    const user = userEvent.setup();

    render(<Table<TestRow> label="All" data={rows} columns={columns} />);

    await user.click(screen.getByRole("button", { name: /name/i }));

    expect(screen.getByText("Sorted by Name asc")).toBeInTheDocument();
  });

  it("reports the range the page covers, not the rows left after filtering", () => {
    render(
      <Table<TestRow>
        label="Filtered page"
        data={[rows[0]]}
        columns={columns}
        total={137}
        rangeCount={50}
        limit={50}
        offset={50}
        onPageChange={vi.fn()}
      />,
    );

    // One row survives a caller-side filter, but the page still spans rows 51
    // to 100 of the result set.
    expect(screen.getByText("Showing 51-100 of 137")).toBeInTheDocument();
  });

  it("falls back to the rendered row count when no page span is given", () => {
    render(
      <Table<TestRow>
        label="Plain page"
        data={rows}
        columns={columns}
        total={40}
        limit={2}
        offset={0}
        onPageChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Showing 1-2 of 40")).toBeInTheDocument();
  });

  it("leaves a row action off the rows it does not apply to", () => {
    render(
      <Table
        data={[
          { id: "1", name: "kept" },
          { id: "2", name: "built-in" },
        ]}
        rowLabel={(row) => row.name}
        columns={[{ key: "name", label: "Name" }]}
        actions={[
          {
            icon: () => null,
            label: "Delete",
            hidden: (row) => row.name === "built-in",
            onClick: () => undefined,
          },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "Delete kept" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Delete built-in" }),
    ).toBeNull();
  });

  it("leaves ordering to the caller when it sorts on the server", async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    const table = (sort: { key: string; order: "asc" | "desc" } | null) => (
      <Table
        data={[
          { id: "1", name: "Zoe" },
          { id: "2", name: "Ada" },
        ]}
        total={40}
        sort={sort}
        onSortChange={onSortChange}
        columns={[{ key: "name", label: "Name", sortable: true }]}
      />
    );
    const { rerender } = render(table(null));

    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(onSortChange).toHaveBeenLastCalledWith({
      key: "name",
      order: "asc",
    });

    rerender(table({ key: "name", order: "asc" }));

    // The rows stay as the server sent them, and the label claims no page scope.
    const cells = screen.getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells).toEqual(["Zoe", "Ada"]);
    expect(screen.getByText("Sorted by Name asc")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(onSortChange).toHaveBeenLastCalledWith({
      key: "name",
      order: "desc",
    });
  });

  it("reports a column filter choice without dropping the header name", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Table
        data={[{ id: "1", role: "admin" }]}
        columns={[
          {
            key: "role",
            label: "Access",
            filter: {
              value: "",
              onChange,
              options: [{ value: "admin", label: "Admin" }],
              allLabel: "All roles",
            },
          },
        ]}
      />,
    );

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by Access" }),
      "admin",
    );

    expect(onChange).toHaveBeenCalledWith("admin");
    expect(
      screen.getByRole("columnheader", { name: "Access" }),
    ).toBeInTheDocument();
  });

  it("offers larger pages", async () => {
    const user = userEvent.setup();
    const onPageSizeChange = vi.fn();

    render(
      <Table
        data={[{ id: "1", name: "Ada" }]}
        columns={[{ key: "name", label: "Name" }]}
        total={300}
        limit={25}
        onPageChange={vi.fn()}
        onPageSizeChange={onPageSizeChange}
      />,
    );

    await user.selectOptions(screen.getByLabelText("Rows per page"), "100");

    expect(onPageSizeChange).toHaveBeenCalledWith(100);
  });
});
