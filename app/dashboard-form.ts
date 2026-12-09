import { useForm } from "@tanstack/react-form";
import type { DashboardFilterValues } from "./dashboard-data";

export const defaultDashboardFilters: DashboardFilterValues = {
  year: "all",
  species: "all",
  sampleType: "all",
  area: "all",
  location: "all",
  query: "",
  includeHistorical: false,
};

export type { DashboardFilterValues } from "./dashboard-data";

export function useDashboardForm() {
  return useForm({
    defaultValues: defaultDashboardFilters,
    onSubmit: () => {},
  });
}

export type DashboardFormApi = ReturnType<typeof useDashboardForm>;
