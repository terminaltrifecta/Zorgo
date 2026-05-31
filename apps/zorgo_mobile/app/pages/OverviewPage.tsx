import { useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator } from "react-native";
import {
    ArrowRight,
    ArrowUp,
    ArrowDown,
    TrendingUp,
    ListOrdered,
} from "lucide-react-native";
import LocationStore, {
    useGetLocations,
    useGetSelectedLocation,
    useSetSelectedLocation,
} from "@zorgo/universal/store/LocationStore";
import { useMetric } from "@zorgo/universal/store/TelemetryStore";
import type {
    MetricComparison,
    MetricResponse,
} from "@zorgo/universal/schemas";
import type { MetricRequestParams } from "@zorgo/universal/store/TelemetryStore";
import type { FilterPickerOption } from "@/components/overview/FilterPicker";
import { Dropdown } from "@/components/ui/Dropdown";
import {
    TIME_PRESETS,
    type TimePresetKey,
    type MetricFormat,
    type Aggregate,
    getPresetRange,
    buildMetricRequestParams,
    formatMetricValue,
    formatCell,
    aggregatePoints,
    getComparisonDisplay,
} from "@/components/overview/overviewHelpers";
import { theme } from "../../constants/theme";
import { endOfDay, startOfDay } from "date-fns";
import { usePageReady } from "@/components/PageNavigation";

export default function OverviewPage() {
    const franchiseId = LocationStore((state) => state.franchiseId);
    const allLocations = useGetLocations();
    const selectedLocation = useGetSelectedLocation();
    const setSelectedLocation = useSetSelectedLocation();
    const fetchLocations = LocationStore((state) => state.fetchLocations);

    const locations = useMemo(
        () =>
            allLocations.filter(
                (location) => location.franchise_id === franchiseId,
            ),
        [allLocations, franchiseId],
    );

    const [timePreset, setTimePreset] = useState<TimePresetKey>("today");
    const [startDate, setStartDate] = useState(() => startOfDay(new Date()));
    const [endDate, setEndDate] = useState(() => endOfDay(new Date()));

    usePageReady(false);

    useEffect(() => {
        if (!franchiseId) return;
        void fetchLocations();
    }, [franchiseId, fetchLocations]);

    useEffect(() => {
        if (!franchiseId || selectedLocation) return;
        setSelectedLocation({
            location_id: 0,
            name: "All Locations",
            franchise_id: franchiseId,
        });
    }, [franchiseId, selectedLocation, setSelectedLocation]);

    const locationOptions = useMemo<FilterPickerOption<number>[]>(
        () => [
            { value: 0, label: "All Locations" },
            ...locations.map((location) => ({
                value: location.location_id,
                label: location.name ?? `Location #${location.location_id}`,
            })),
        ],
        [locations],
    );

    const timePresetOptions = useMemo<FilterPickerOption<TimePresetKey>[]>(
        () =>
            TIME_PRESETS.map((preset) => ({
                value: preset.key,
                label: preset.label,
            })),
        [],
    );

    const selectedLocationId = selectedLocation?.location_id ?? 0;

    const selectedLocationOption = useMemo(
        () =>
            locationOptions.find(
                (option) => option.value === selectedLocationId,
            ),
        [locationOptions, selectedLocationId],
    );

    const selectedTimeOption = useMemo(
        () => timePresetOptions.find((option) => option.value === timePreset),
        [timePresetOptions, timePreset],
    );

    const locationIds = selectedLocationId === 0 ? [] : [selectedLocationId];

    const metricBase = useMemo(() => {
        if (!franchiseId) return null;
        return {
            franchiseId,
            locationIds,
            startDate,
            endDate,
        };
    }, [franchiseId, locationIds, startDate, endDate]);

    const revenueParams = useMemo(
        () =>
            metricBase
                ? buildMetricRequestParams(
                      "revenue",
                      metricBase.startDate,
                      metricBase.endDate,
                      metricBase.franchiseId,
                      metricBase.locationIds,
                  )
                : null,
        [metricBase],
    );
    const ordersParams = useMemo(
        () =>
            metricBase
                ? buildMetricRequestParams(
                      "order_count",
                      metricBase.startDate,
                      metricBase.endDate,
                      metricBase.franchiseId,
                      metricBase.locationIds,
                  )
                : null,
        [metricBase],
    );
    const avgOrderParams = useMemo(
        () =>
            metricBase
                ? buildMetricRequestParams(
                      "average_order_value",
                      metricBase.startDate,
                      metricBase.endDate,
                      metricBase.franchiseId,
                      metricBase.locationIds,
                  )
                : null,
        [metricBase],
    );
    const topItemsParams = useMemo(
        () =>
            metricBase
                ? buildMetricRequestParams(
                      "items_sold",
                      metricBase.startDate,
                      metricBase.endDate,
                      metricBase.franchiseId,
                      metricBase.locationIds,
                  )
                : null,
        [metricBase],
    );
    const topCustomersParams = useMemo(
        () =>
            metricBase
                ? buildMetricRequestParams(
                      "top_customers",
                      metricBase.startDate,
                      metricBase.endDate,
                      metricBase.franchiseId,
                      metricBase.locationIds,
                  )
                : null,
        [metricBase],
    );
    const trafficParams = useMemo(
        () =>
            metricBase
                ? buildMetricRequestParams(
                      "traffic_sources",
                      metricBase.startDate,
                      metricBase.endDate,
                      metricBase.franchiseId,
                      metricBase.locationIds,
                      false,
                  )
                : null,
        [metricBase],
    );
    const peakHoursParams = useMemo(
        () =>
            metricBase
                ? buildMetricRequestParams(
                      "peak_traffic_hours",
                      metricBase.startDate,
                      metricBase.endDate,
                      metricBase.franchiseId,
                      metricBase.locationIds,
                      false,
                  )
                : null,
        [metricBase],
    );

    const handleLocationChange = (locationId: number) => {
        if (locationId === 0) {
            setSelectedLocation({
                location_id: 0,
                name: "All Locations",
                franchise_id: franchiseId ?? 1,
            });
            return;
        }

        const location = locations.find(
            (loc) => loc.location_id === locationId,
        );
        if (location) setSelectedLocation(location);
    };

    const handleTimePresetChange = (preset: TimePresetKey) => {
        setTimePreset(preset);
        const range = getPresetRange(preset);
        setStartDate(range.start);
        setEndDate(range.end);
    };

    return (
        <ScrollView className="flex-1">
            <View className="gap-8 pb-8">
                <View className="gap-2">
                    <Text className="text-white text-4xl font-bold">
                        Overview
                    </Text>
                    <Text className="text-white text-lg opacity-75">
                        Here's a quick overview of your restaurant's
                        performance.
                    </Text>
                </View>

                {!franchiseId ? (
                    <Text className="text-white/60 text-lg">
                        Select a franchise on the Account tab to view your
                        dashboard.
                    </Text>
                ) : (
                    <>
                        <View className="flex-row gap-3">
                            <View className="flex-1">
                                <Dropdown<FilterPickerOption<number>>
                                    selected={selectedLocationOption}
                                    setSelected={(option) =>
                                        handleLocationChange(option.value)
                                    }
                                    isSelected={(option) =>
                                        option.value === selectedLocationId
                                    }
                                    getLabel={(option) => option.label}
                                    options={locationOptions}
                                />
                            </View>
                            <View className="flex-1">
                                <Dropdown<FilterPickerOption<TimePresetKey>>
                                    selected={selectedTimeOption}
                                    setSelected={(option) =>
                                        handleTimePresetChange(option.value)
                                    }
                                    isSelected={(option) =>
                                        option.value === timePreset
                                    }
                                    getLabel={(option) => option.label}
                                    options={timePresetOptions}
                                />
                            </View>
                        </View>

                        <View className="h-[1px] bg-white/10 w-full my-1" />

                        <TimeseriesStatCard
                            title="Revenue"
                            params={revenueParams}
                            format="currency"
                            aggregate="sum"
                        />

                        <View className="h-[1px] bg-white/10 w-full my-1" />

                        <TimeseriesStatCard
                            title="Orders"
                            params={ordersParams}
                            format="integer"
                            aggregate="sum"
                        />

                        <View className="h-[1px] bg-white/10 w-full my-1" />

                        <TimeseriesStatCard
                            title="Avg Order Value"
                            params={avgOrderParams}
                            format="currency"
                            aggregate="mean"
                        />

                        <View className="h-[1px] bg-white/10 w-full my-1" />

                        <TableRankingCard
                            title="Top Items"
                            subject="Item"
                            metric="Revenue"
                            params={topItemsParams}
                            max={3}
                        />

                        <View className="h-[1px] bg-white/10 w-full my-1" />

                        <TableRankingCard
                            title="Top Customers"
                            subject="Customer"
                            metric="Times Ordered"
                            params={topCustomersParams}
                            max={3}
                        />

                        <View className="h-[1px] bg-white/10 w-full my-1" />

                        <TableRankingCard
                            title="Traffic Sources"
                            subject="Source"
                            metric="Sessions"
                            params={trafficParams}
                            max={5}
                        />

                        <View className="h-[1px] bg-white/10 w-full my-1" />

                        <TableRankingCard
                            title="Peak Traffic Hours"
                            subject="Hour (local)"
                            metric="Sessions"
                            params={peakHoursParams}
                            max={5}
                        />
                    </>
                )}
            </View>
        </ScrollView>
    );
}

function TimeseriesStatCard({
    title,
    params,
    format,
    aggregate,
}: {
    title: string;
    params: MetricRequestParams | null;
    format: MetricFormat;
    aggregate: Aggregate;
}) {
    const { data, loading } = useMetric(params);

    const value =
        data?.result.kind === "timeseries"
            ? aggregatePoints(data.result.points, aggregate)
            : null;

    return (
        <StatCard
            title={title}
            value={value}
            format={format}
            comparison={data?.comparison}
            loading={loading && !data}
        />
    );
}

function TableRankingCard({
    title,
    subject,
    metric,
    params,
    max,
}: {
    title: string;
    subject: string;
    metric: string;
    params: MetricRequestParams | null;
    max: number;
}) {
    const { data, loading } = useMetric(params);
    const rankings = useMemo(() => tableRowsToRankings(data, max), [data, max]);

    return (
        <RankingCard
            title={title}
            subject={subject}
            metric={metric}
            rankings={rankings}
            loading={loading && !data}
        />
    );
}

function tableRowsToRankings(
    data: MetricResponse | undefined,
    max: number,
): [string, string][] {
    if (data?.result.kind !== "table") return [];

    const columns = data.result.columns;
    return data.result.rows
        .slice(0, max)
        .map((row) => [
            formatCell(row[0], columns[0]?.dataType),
            formatCell(row[1], columns[1]?.dataType),
        ]);
}

interface StatCardProps {
    title: string;
    value: number | null;
    format: MetricFormat;
    comparison?: MetricComparison | null;
    loading?: boolean;
}

const StatCard = ({
    title,
    value,
    format,
    comparison,
    loading,
}: StatCardProps) => {
    const formattedValue =
        value === null ? "—" : formatMetricValue(value, format);
    const { percentageChange, formattedChange, isUp, isDown } =
        getComparisonDisplay(comparison, format);

    let changeIcon = <ArrowRight size={16} color="white" />;
    let changeColor = "white";
    if (isUp) {
        changeIcon = <ArrowUp size={16} color="rgb(16,185,129)" />;
        changeColor = "rgb(16,185,129)";
    } else if (isDown) {
        changeIcon = <ArrowDown size={16} color="rgb(239,68,68)" />;
        changeColor = "rgb(239,68,68)";
    }

    return (
        <View className="gap-2">
            <View className="flex-row items-center gap-2 opacity-50">
                <TrendingUp size={20} color="white" strokeWidth={2.5} />
                <Text className="text-white text-xl font-semibold">
                    {title}
                </Text>
            </View>
            <View className="gap-1">
                {loading ? (
                    <ActivityIndicator
                        color={theme.white}
                        className="self-end py-2"
                    />
                ) : (
                    <>
                        <Text className="text-white text-4xl font-bold">
                            {formattedValue}
                        </Text>
                        <View className="flex-row items-center gap-2">
                            {changeIcon}
                            <Text
                                className="text-lg font-medium"
                                style={{ color: changeColor }}
                            >
                                {Math.abs(percentageChange).toFixed(2)}% (
                                {formattedChange})
                            </Text>
                        </View>
                    </>
                )}
            </View>
        </View>
    );
};

interface RankingCardProps {
    title: string;
    subject: string;
    metric: string;
    rankings: [string, string][];
    loading?: boolean;
}

const RankingCard = ({
    title,
    subject,
    metric,
    rankings,
    loading,
}: RankingCardProps) => {
    return (
        <View className="gap-2">
            <View className="flex-row items-center gap-2 opacity-50">
                <ListOrdered size={20} color="white" strokeWidth={2.5} />
                <Text className="text-white text-xl font-semibold">
                    {title}
                </Text>
            </View>
            <View className="gap-1">
                <View className="flex-row items-center justify-between opacity-50">
                    <Text className="text-white text-lg">{subject}</Text>
                    <Text className="text-white text-lg">{metric}</Text>
                </View>

                {loading ? (
                    <ActivityIndicator
                        color={theme.white}
                        className="self-center py-4"
                    />
                ) : rankings.length === 0 ? (
                    <Text className="text-white/60 text-lg py-2">
                        No data for this period.
                    </Text>
                ) : (
                    rankings.map((ranking, index) => (
                        <View
                            className="flex-row items-center justify-between"
                            key={`${ranking[0]}-${index}`}
                        >
                            <Text
                                className="text-white text-lg flex-1 pr-4"
                                numberOfLines={1}
                            >
                                {index + 1}. {ranking[0]}
                            </Text>
                            <Text className="text-white text-lg">
                                {ranking[1]}
                            </Text>
                        </View>
                    ))
                )}
            </View>
        </View>
    );
};
