import {
  Category,
  MenuItem,
  ItemVariant,
  Rule,
  Component,
  supabase,
} from "@zorgo";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { PostgrestError } from "@supabase/supabase-js";
import UniversalMenuStore from "@zorgo/universal/store/MenuStore";
import { Location, Order } from "@zorgo";
import {
  MetricRequest,
  DataPoint,
  CardConfig,
  RawStats,
} from "@zorgo/universal/interfaces";
import { API_BASE_URL } from "@zorgo";
import isEqual from "fast-deep-equal";
import { Metric } from "@zorgo/universal/interfaces";

interface PerformanceDataState {
  cardConfigs: CardConfig[]; // how the ui is rendered
  dataPoints: DataPoint[];
  addDataPoints: (dataPoints: DataPoint[]) => void;
  init: () => Promise<void>;
  fetchData: (requests: MetricRequest[]) => Promise<void>;
  setPropertyBeingSorted: (
    metricId: number,
    propertyBeingSorted: number
  ) => void;
  setSortOrder: (metricId: number, sortOrder: boolean) => void;

  availableMetrics: Metric[];
  recentRequests: MetricRequest[];
  setWindowWidth: (windowWidth: number) => void;

  activeRequests: number[];
  // array where each element represents a metric id;
  // so so [2, 3, 6] would mean we're dealing with metric ids 1, 2, and 3
  //
  //  value of an element represents which index
  // of recentRequests the metric

  // if the newest data for metric 3 has index 26 in the recentRequests, array,
  // then activeRequests[3] = 26

  // in the case the user navigates back to a request that already exists, we set the value back to said metric

  windowWidth: number;

  // raw stats returned from the backend, indexed by metricRequestIndex
  rawStatsByRequest: RawStats[][];
}

const PerformanceDataStore = create<PerformanceDataState>()(
  immer((set, get) => ({
    dataPoints: [],
    recentRequests: [],
    activeRequests: [],
    windowWidth: window.innerWidth,
    rawStatsByRequest: [],

    setPropertyBeingSorted: (metricId, propertyBeingSorted) => {
      set((state) => {
        const metric = state.availableMetrics.find(
          (m) => m.metricId === metricId
        );
        if (metric) {
          metric.propertyBeingSorted = propertyBeingSorted;
        }
      });
    },
    setSortOrder: (metricId, sortOrder) => {
      set((state) => {
        const metric = state.availableMetrics.find(
          (m) => m.metricId === metricId
        );
        if (metric) {
          metric.sortOrder = sortOrder;
        }
      });
    },

    setWindowWidth: (windowWidth: number) => {
      set((state) => {
        state.windowWidth = windowWidth;
      });
    },

    availableMetrics: [
      {
        metricId: 1,
        metricTypeId: 2, //timeseries
        metricName: "Revenue for This Period",
        propertyBeingSorted: 0, //corresponds to index of property in properties array
        sortOrder: false, // true for descending, false for ascending
        primaryPropertyIndex: 0,
        properties: [
          {
            dataName: "revenue",
            dataType: "currency",
            sortable: false,
          },
          {
            dataName: "time",
            dataType: "date",
            sortable: false,
          },
        ],
      },
      {
        metricId: 2,
        metricTypeId: 1, //ordered list
        metricName: "Items Sold",
        propertyBeingSorted: 1, //corresponds to index of property in properties array
        sortOrder: false, // true for descending, false for ascending
        // primary property should be the Item name (index 0)
        primaryPropertyIndex: 0,
        properties: [
          {
            dataName: "Item",
            dataType: "string",
            sortable: false,
          },
          {
            dataName: "Revenue",
            dataType: "currency",
            sortable: true,
          },
          {
            dataName: "Quantity",
            dataType: "integer",
            sortable: true,
          },
        ],
      },
      {
        metricId: 3,
        metricTypeId: 1, //ordered list
        metricName: "Most Added Ingredients",
        propertyBeingSorted: 1,
        sortOrder: false,
        primaryPropertyIndex: 0,
        properties: [
          {
            dataName: "Component",
            dataType: "string",
            sortable: false,
          },
          {
            dataName: "Quantity",
            dataType: "integer",
            sortable: true,
          },
          {
            dataName: "Revenue",
            dataType: "currency",
            sortable: true,
          },
        ],
      },
      {
        metricId: 4,
        metricTypeId: 1, //ordered list
        metricName: "Most Removed Ingredients",
        propertyBeingSorted: 1,
        sortOrder: false,
        primaryPropertyIndex: 0,
        properties: [
          {
            dataName: "Component",
            dataType: "string",
            sortable: false,
          },
          {
            dataName: "Times Removed",
            dataType: "integer",
            sortable: true,
          },
        ],
      },
      {
        metricId: 5,
        metricTypeId: 1, //ordered list
        metricName: "Most Sold Ingredients",
        propertyBeingSorted: 1,
        sortOrder: false,
        primaryPropertyIndex: 0,
        properties: [
          {
            dataName: "Component",
            dataType: "string",
            sortable: false,
          },
          {
            dataName: "Total Servings",
            dataType: "number",
            sortable: true,
          },
          {
            dataName: "Times Included",
            dataType: "integer",
            sortable: true,
          },
        ],
      },
      {
        metricId: 6,
        metricTypeId: 1, // ordered list
        metricName: "Top Customers",
        propertyBeingSorted: 2, // times ordered
        sortOrder: false,
        primaryPropertyIndex: 0,
        properties: [
          {
            dataName: "Name",
            dataType: "string",
            sortable: false,
          },
          {
            dataName: "Phone Number",
            dataType: "string",
            sortable: false,
          },
          {
            dataName: "Times Ordered",
            dataType: "integer",
            sortable: true,
          },
          {
            dataName: "Avg Order Value",
            dataType: "currency",
            sortable: true,
          },
          {
            dataName: "Total Order Value",
            dataType: "currency",
            sortable: true,
          },
        ],
      },
      {
        metricId: 6,
        metricTypeId: 1, // ordered list
        metricName: "Top Customers",
        propertyBeingSorted: 2, // times ordered
        sortOrder: false,
        primaryPropertyIndex: 0,
        properties: [
          {
            dataName: "Name",
            dataType: "string",
            sortable: false,
          },
          {
            dataName: "Phone Number",
            dataType: "string",
            sortable: false,
          },
          {
            dataName: "Times Ordered",
            dataType: "integer",
            sortable: true,
          },
          {
            dataName: "Avg Order Value",
            dataType: "currency",
            sortable: true,
          },
          {
            dataName: "Total Order Value",
            dataType: "currency",
            sortable: true,
          },
        ],
      },
      {
        metricId: 7,
        metricTypeId: 2, // timeseries
        metricName: "Average Order Value Over Time",
        propertyBeingSorted: 0,
        sortOrder: false,
        primaryPropertyIndex: 0,
        properties: [
          {
            dataName: "Avg Order Value",
            dataType: "currency",
            sortable: false,
          },
          {
            dataName: "Time",
            dataType: "date",
            sortable: false,
          },
        ],
      },
    ],

    cardConfigs: [
      {
        id: 1,
        metricId: 1,
        type: "graph",
        title: "Total Revenue for This Period",
        propertyIndex: 0,
        stat: "sum",
      },

      {
        id: 9,
        metricId: 7,
        type: "graph",
        title: "Average Order Value",
        propertyIndex: 0,
        stat: "mean",
      },
      {
        id: 3,
        metricId: 1,
        type: "graph",
        title: "Total Orders for This Period",
        propertyIndex: 0,
        stat: "count",
      },
      { id: 4, metricId: 2, type: "list", title: "Items Sold" },
      { id: 5, metricId: 3, type: "list", title: "Most Added Ingredients" },
      { id: 6, metricId: 4, type: "list", title: "Most Removed Ingredients" },
      { id: 7, metricId: 5, type: "list", title: "Most Sold Ingredients" },
      { id: 8, metricId: 6, type: "list", title: "Top Customers" },

    ],

    addDataPoints: (dataPoints: DataPoint[]) => {
      set((state) => {
        state.dataPoints.push(...dataPoints);
      });
    },

    init: async () => {
      return;
    },
    fetchData: async (requests: MetricRequest[]) => {
      const { recentRequests } = get();
      const newDataPoints: DataPoint[] = [];

      // requests that are already cached
      const filtered = requests.filter(
        (r) => !recentRequests.some((old) => isEqual(old, r))
      );

      // reference existing request if identical to one user passed
      if (filtered.length === 0) {
        console.log("no new requests");

        for (const incoming of requests) {
          const redundantIndex = recentRequests.findIndex((old) =>
            isEqual(old, incoming)
          );

          set((state) => {
            state.activeRequests[incoming.metricId] = redundantIndex;
          });
        }
        return; // return since no new data
      }

      // fetch data from api for each new request
      for (const r of filtered) {
        const res = await fetch(`${API_BASE_URL}/metrics`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            request: r,
            windowWidth: get().windowWidth,
          }),
        });

        const raw = await res.json();
        console.log("raw", raw);

        // backend returns { dataPoints, stats }
        const backendDataPoints: DataPoint[] = raw.dataPoints ?? [];
        const backendStats: RawStats[] = raw.stats ?? [];

        const cleaned = backendDataPoints.filter(
          // keep parity with previous behavior; filter out null "value" if present
          (dp: any) => dp.value !== null
        );

        if (cleaned.length === 0) {
          console.log("no datapoints found for request", r);
        }

        set((state) => {
          state.recentRequests.push(r);
        });

        const indexOfLatestRequest = get().recentRequests.length - 1;

        // store raw stats for this request index so hooks can consume them
        set((state) => {
          state.rawStatsByRequest[indexOfLatestRequest] = backendStats;
        });

        // add index parent request index to datapoint objects
        set((state) => {
          state.activeRequests[r.metricId] = indexOfLatestRequest;
        });


        newDataPoints.push(
          ...cleaned.map((dp: any) => ({
            ...dp,
            metricRequestIndex: indexOfLatestRequest,
          }))
        );
      }

      if (newDataPoints.length > 0) {
        get().addDataPoints(newDataPoints);
      }
    },
  }))
);

export default PerformanceDataStore;
export const fetchData = async (requests: MetricRequest[]) => {
  return await PerformanceDataStore.getState().fetchData(requests);
};
export const useGetDataPoints = () => {
  return PerformanceDataStore((state) => state.dataPoints);
};
export const useGetRawStatsByRequest = () => {
  return PerformanceDataStore((state) => state.rawStatsByRequest);
};
export const useGetRecentRequests = () => {
  return PerformanceDataStore((state) => state.recentRequests);
};
export const useGetActiveRequests = () => {
  return PerformanceDataStore((state) => state.activeRequests);
};
export const useGetAvailableMetrics = () => {
  return PerformanceDataStore((state) => state.availableMetrics);
};
export const useSetPropertyBeingSorted = () => {
  return PerformanceDataStore((state) => state.setPropertyBeingSorted);
};
export const useSetSortOrder = () => {
  return PerformanceDataStore((state) => state.setSortOrder);
};
export const useGetCardConfigs = () => {
  return PerformanceDataStore((state) => state.cardConfigs);
};
