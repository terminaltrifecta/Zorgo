"use client";

import { useEffect, useState } from "react";
import PerformanceDataStore, {
  fetchData,
  useGetActiveRequests,
  useGetCardConfigs,
} from "@/stores/MetricStore";
import Chart from "./MetricGraph";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useGetSelectedLocation,
  useGetLocations,
  useSetSelectedLocation,
  useInitialize,
} from "@zorgo/universal/store/LocationStore";

import MetricListCard from "./MetricListSummary";
import { MetricRequest, CardConfig } from "@zorgo/universal/interfaces";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  addYears,
} from "date-fns";
import { useGetMetricData } from "./MetricHooks";
import { MetricUIData } from "@zorgo/universal/interfaces";
import List from "./MetricList";

import MetricGraphSummary from "./MetricGraphSummary";

import { useGetAvailableMetrics } from "@/stores/MetricStore";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const handler = (event: MediaQueryListEvent) =>
      setIsMobile(event.matches);

    setIsMobile(mediaQuery.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, [breakpoint]);

  return isMobile;
}

export default function DashboardPage() {
  // === location bullshit that should be its own component ===
  const locations = useGetLocations();
  const selectedLocation = useGetSelectedLocation();
  const setSelectedLocation = useSetSelectedLocation();

  useEffect(() => {
    useInitialize();
  }, []);

  // === selected date n time ===
  const [startDate, setStartDate] = useState<Date>(new Date("2025-01-01"));
  const [endDate, setEndDate] = useState<Date>(new Date("2025-12-31"));

  // === metrics and its data ===
  const availableMetrics = useGetAvailableMetrics();
  const [selectedCard, setSelectedCard] = useState<number>(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const isMobile = useIsMobile();
  const cardConfigs = useGetCardConfigs();
  const selectedMetricId =
    (cardConfigs.find((c) => c.id === selectedCard) ?? cardConfigs[0])
      ?.metricId ?? 1;
  const selectedCardConfig = cardConfigs.find((c) => c.id === selectedCard);
  const metricData = useGetMetricData(selectedMetricId) as MetricUIData;

  useEffect(() => {
    const requests: MetricRequest[] = [];
    for (const metric of availableMetrics) {
      requests.push({
        franchiseId: 1,
        locationId:
          selectedLocation?.location_id === 0
            ? []
            : [selectedLocation?.location_id!],
        metricId: metric.metricId,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      });
    }
    fetchData(requests);
  }, [selectedLocation, startDate, endDate]);

  useEffect(() => {
    if (!isMobile) {
      setIsModalOpen(false);
    }
  }, [isMobile]);

  const handleCardSelect = (cardId: number) => {
    setSelectedCard(cardId);
    if (isMobile) {
      setIsModalOpen(true);
    }
  };

  return (
    <>
      <div className="flex flex-col min-h-screen bg-background">
        <header className="border-b bg-card/50 backdrop-blur-sm">
          <div className="p-6">
            <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          </div>
        </header>

        <main className="flex-1 p-6">
          <div className="flex flex-row gap-2 justify-left mb-4">
            <Select
              value={
                selectedLocation?.location_id === 0
                  ? "all"
                  : (selectedLocation?.name?.toString() ?? "")
              }
              onValueChange={(v) =>
                setSelectedLocation(
                  v === "all"
                    ? { location_id: 0, name: "All Locations", franchise_id: 1 }
                    : locations.find((loc) => loc.name === v)!
                )
              }
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                {locations.map((loc) => (
                  <SelectItem key={loc.location_id} value={loc.name}>
                    {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              onClick={() => {
                setStartDate(startOfDay(new Date()));
                setEndDate(endOfDay(new Date()));
              }}
            >
              Today
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setStartDate(startOfWeek(new Date()));
                setEndDate(endOfWeek(new Date()));
              }}
            >
              This Week
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setStartDate(startOfMonth(new Date()));
                setEndDate(endOfMonth(new Date()));
              }}
            >
              This Month
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setStartDate(startOfYear(new Date()));
                setEndDate(endOfYear(new Date()));
              }}
            >
              This Year
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setStartDate(startOfYear(new Date(0)));
                setEndDate(endOfYear(addYears(new Date(), 100)));
              }}
            >
              All Time
            </Button>
          </div>
          <div className="gap-4 flex flex-col">
            <div className="flex gap-4 flex-col md:flex-row">
              <div
                className="flex-1 overflow-y-auto max-h-[60vh]"
                style={{
                  maskImage:
                    "linear-gradient(to bottom, black 0%, black calc(100% - 32px), transparent 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, black 0%, black calc(100% - 32px), transparent 100%)",
                }}
              >
                <div className="bg-card rounded-lg p-6">
                  <div className="grid grid-cols-2 gap-2">
                    {/* order money cards */}

                    {cardConfigs.map((card) =>
                      card.type === "graph" ? (
                        <MetricGraphSummary
                          key={card.id}
                          title={card.title}
                          data={useGetMetricData(card.metricId) as MetricUIData}
                          propertyIndex={card.propertyIndex}
                          selectedStatProperty={card.stat}
                          selected={selectedCard === card.id}
                          onClick={() => handleCardSelect(card.id)}
                        />
                      ) : (
                        <div key={card.id} className="col-span-2">
                          <MetricListCard
                            data={
                              useGetMetricData(card.metricId) as MetricUIData
                            }
                            selected={selectedCard === card.id}
                            onClick={() => handleCardSelect(card.id)}
                          />
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
              {!isMobile && (
                <div className="w-3/5 flex-shrink-0">
                  <div className="bg-card rounded-lg border p-12">
                    {/* right hand side of content */}

                    {availableMetrics.find(
                      (m) => m.metricId === selectedMetricId
                    )?.metricTypeId === 1 ? (
                      <List data={metricData} />
                    ) : (
                      <Chart data={metricData} />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {isMobile && (
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selectedCardConfig?.title ?? "Details"}</DialogTitle>
            </DialogHeader>
            {availableMetrics.find((m) => m.metricId === selectedMetricId)
              ?.metricTypeId === 1 ? (
              <List data={metricData} />
            ) : (
              <Chart data={metricData} />
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
