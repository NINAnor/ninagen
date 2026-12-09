import { useRef } from "react";
import { createSortedRowModel, rowSortingFeature, sortFn_alphanumeric, sortFn_basic, sortFn_text, tableFeatures, useTable } from "@tanstack/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { filterAvailableSamples, numberFormat } from "../dashboard-data";
import type { AvailableSampleRecord, DashboardFilterValues } from "../dashboard-data";
import type { DashboardFormApi } from "../dashboard-form";
import { dashboardDataQueryKey, emptyDashboardData, fetchDashboardData } from "../dashboard-data-query";
import { SkeletonBlock } from "./skeleton-block";

const inventoryTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
});

const inventoryColumns: ColumnDef<typeof inventoryTableFeatures, AvailableSampleRecord>[] = [
  {
    accessorKey: "species",
    header: "Art",
    sortFn: "text",
    cell: (info) => <span className="font-semibold text-secondary">{info.row.original.species}</span>,
  },
  {
    accessorFn: (record) => record.sampleType ?? "Ukjent",
    id: "sampleType",
    header: "Prøvetype",
    sortFn: "text",
    cell: (info) => <span className="badge badge-outline badge-sm">{info.row.original.sampleType ?? "Ukjent"}</span>,
  },
  {
    accessorFn: (record) => record.area ?? "Ukjent",
    id: "area",
    header: "Område",
    sortFn: "text",
    cell: (info) => <span>{info.row.original.area ?? "Ukjent"}</span>,
  },
  {
    accessorKey: "collectionYear",
    header: "Innsamlingsår",
    sortFn: "basic",
    cell: (info) => info.row.original.collectionYear === null || info.row.original.collectionYear === 0 ? "Ukjent" : info.row.original.collectionYear,
  },
  {
    accessorFn: (record) => record.location ?? record.locationCode ?? record.riverId ?? "Ukjent",
    id: "location",
    header: "Lokalitet / elv",
    sortFn: "text",
    cell: (info) => <><span>{info.row.original.location ?? "Ukjent lokalitet"}</span><span className="block text-xs opacity-60">{info.row.original.locationCode ?? info.row.original.riverId ?? ""}</span></>,
  },
  {
    accessorFn: (record) => record.locationFylke ?? "Ukjent",
    id: "locationFylke",
    header: "Fylke",
    sortFn: "text",
    cell: (info) => <span>{info.row.original.locationFylke ?? "Ukjent"}</span>,
  },
  {
    accessorKey: "sampleCount",
    header: "Tilgjengelige prøver",
    sortFn: "basic",
    cell: (info) => <strong className="font-semibold text-secondary">{numberFormat.format(info.row.original.sampleCount)}</strong>,
  },
];

type InventoryTableProps = {
  form: DashboardFormApi;
  filters: DashboardFilterValues;
};

function availableSampleRowId(record: AvailableSampleRecord) {
  return JSON.stringify([record.speciesId, record.collectionYear, record.sampleTypeId, record.areaId, record.locationId, record.locationCode, record.riverId, record.sampleCount]);
}

export function InventoryTable({ form, filters }: InventoryTableProps) {
  const dashboardQuery = useQuery({ queryKey: dashboardDataQueryKey, queryFn: fetchDashboardData });
  const allRecords = (dashboardQuery.data ?? emptyDashboardData).availableSamples;
  const records = filterAvailableSamples(allRecords, filters);
  const sampleTotal = records.reduce((total, record) => total + record.sampleCount, 0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const table = useTable({
    features: inventoryTableFeatures,
    columns: inventoryColumns,
    data: records,
    getRowId: availableSampleRowId,
    initialState: { sorting: [{ id: "sampleCount", desc: true }] },
  });
  const rows = table.getRowModel().rows;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 40,
    getItemKey: (index) => rows[index]?.id ?? index,
    overscan: 5,
    useFlushSync: false,
  });
  const virtualRows = virtualizer.getVirtualItems();
  const paddingTop = virtualRows[0]?.start ?? 0;
  const paddingBottom = virtualRows.length > 0 ? virtualizer.getTotalSize() - (virtualRows.at(-1)?.end ?? 0) : 0;

  if (dashboardQuery.isPending) {
    return <section className="card card-border bg-base-100 shadow-sm mb-4"><div className="card-body p-4"><SkeletonBlock className="h-4 w-44" /><div className="mt-4 flex flex-col gap-3">{[0, 1, 2, 3].map((row) => <div className="grid grid-cols-5 gap-4 border-t border-base-200 py-3" key={row}>{[0, 1, 2, 3, 4].map((column) => <SkeletonBlock className="h-3 w-full" key={column} />)}</div>)}</div></div></section>;
  }

  if (dashboardQuery.isError) {
    return <section className="card card-border bg-base-100 shadow-sm mb-4"><div className="card-body p-4"><div role="alert" className="alert alert-error alert-soft">Kunne ikke laste inn prøvetilgjengeligheten. <button className="btn btn-error btn-xs" onClick={() => dashboardQuery.refetch()}>Prøv igjen</button></div></div></section>;
  }

  return (
    <section className="card card-border scroll-mt-24 bg-base-100 shadow-sm mb-4" id="samples">
      <div className="card-body p-0">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start justify-between gap-3"><div><h2 className="card-title text-base">Prøvetilgjengelighet</h2><p className="text-sm text-base-content/60">Grupperte poster som samsvarer med filtrene</p></div><span className="badge badge-ghost badge-sm">{numberFormat.format(records.length)} poster</span></div>
          <form.Field name="query">{(field) => <label className="input input-bordered input-sm w-full sm:max-w-xs"><Search className="size-4 opacity-60" aria-hidden="true" /><input className="grow" aria-label="Søk i prøvetilgjengeligheten" placeholder="Søk etter art, lokalitet eller ID" value={field.state.value} onChange={(event) => field.handleChange(event.currentTarget.value)} /></label>}</form.Field>
        </div>
        <div className="max-h-96 overflow-auto" ref={scrollRef}><table className="table table-sm table-pin-rows"><thead className="bg-base-200">{table.getHeaderGroups().map((headerGroup) => <tr key={headerGroup.id}>{headerGroup.headers.map((header) => {
          const sortDirection = header.column.getIsSorted();
          const SortIcon = sortDirection === "asc" ? ArrowUp : sortDirection === "desc" ? ArrowDown : ArrowUpDown;
          return <th key={header.id} scope="col" aria-sort={sortDirection === "asc" ? "ascending" : sortDirection === "desc" ? "descending" : undefined}><button className="btn btn-ghost btn-xs h-auto min-h-0 p-0 normal-case" onClick={header.column.getToggleSortingHandler()}><table.FlexRender header={header} /><SortIcon aria-hidden="true" size={12} /></button></th>;
        })}</tr>)}</thead><tbody>
          {paddingTop > 0 && <tr aria-hidden="true"><td colSpan={inventoryColumns.length} style={{ height: paddingTop, padding: 0, border: 0 }} /></tr>}
          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            return <tr key={row.id} ref={virtualizer.measureElement} data-index={virtualRow.index} className="h-10 hover:bg-base-200">{row.getAllCells().map((cell) => <td key={cell.id}><table.FlexRender cell={cell} /></td>)}</tr>;
          })}
          {paddingBottom > 0 && <tr aria-hidden="true"><td colSpan={inventoryColumns.length} style={{ height: paddingBottom, padding: 0, border: 0 }} /></tr>}
          {rows.length === 0 && <tr><td className="text-center text-base-content/60" colSpan={inventoryColumns.length}>Ingen poster funnet. Prøv å endre eller nullstille filtrene.</td></tr>}
        </tbody></table></div>
        <div className="flex justify-between gap-3 border-t border-base-200 px-4 py-3 text-xs text-base-content/60"><span>Viser <strong className="text-base-content">{numberFormat.format(records.length)}</strong> av {numberFormat.format(allRecords.length)} grupperte poster · {numberFormat.format(sampleTotal)} prøver</span></div>
      </div>
    </section>
  );
}
