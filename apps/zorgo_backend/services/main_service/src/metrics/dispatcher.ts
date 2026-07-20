import type { Pool } from "pg";
import type {
	MetricId,
	InteractionsMetricRequest,
} from "@zorgo/universal/schemas";
import type { MetricHandler } from "./queries/types";
import { getSystemErrorsCount } from "./queries/systemErrorsCount";
import { getSystemErrorsList } from "./queries/systemErrorsList";
import { getDeviceHealth } from "./queries/deviceHealth";
import { getDeviceHealthByCheck } from "./queries/deviceHealthByCheck";
import { getDeviceHealthBucketDetail } from "./queries/deviceHealthBucketDetail";
import { getDeviceHealthDeviceDetail } from "./queries/deviceHealthDetail";
import { getRevenue } from "./queries/orders/revenue";
import { getOrderCount } from "./queries/orders/orderCount";
import { getAverageOrderValue } from "./queries/orders/averageOrderValue";
import { getItemsSold } from "./queries/orders/itemsSold";
import { getTopCustomers } from "./queries/orders/topCustomers";
import {
	getSessionCount,
	getUniqueVisitors,
	getAvgSessionDuration,
	getBounceRate,
	getPagesPerSession,
} from "./queries/website/trafficMetrics";
import {
	getPagePerformance,
	getTopLandingPages,
	getTopExitPages,
} from "./queries/website/pageMetrics";
import {
	getReferralBreakdown,
	getUtmCampaignPerformance,
	getShortUrlClicks,
	getShortUrlPerformance,
} from "./queries/website/marketingMetrics";
import {
	getWebsiteConversionFunnel,
	getVisitToOrderRate,
} from "./queries/website/conversionMetrics";
import {
	getNewVsReturning,
	getPeakActivity,
	getCustomerJourneyTime,
} from "./queries/website/customerMetrics";
import {
	getTrafficSources,
	getMobileDesktopSplit,
	getPeakTrafficHours,
	getBlastToSiteFollowup,
	getItemPageToOrderRate,
} from "./queries/website/insightsMetrics";
import { getPromoMessages } from "./queries/personal_marketer/messageQueue";

export const metricsDispatcher: Record<MetricId, MetricHandler> = {
	// System / Device
	system_errors_count: getSystemErrorsCount,
	system_errors_list: getSystemErrorsList,
	device_health: getDeviceHealth,
	device_health_by_check: getDeviceHealthByCheck,
	device_health_bucket_detail: getDeviceHealthBucketDetail,
	device_health_device_detail: getDeviceHealthDeviceDetail,
	// Orders / Revenue
	revenue: getRevenue,
	order_count: getOrderCount,
	average_order_value: getAverageOrderValue,
	items_sold: getItemsSold,
	top_customers: getTopCustomers,
	// Website Traffic
	session_count: getSessionCount,
	unique_visitors: getUniqueVisitors,
	avg_session_duration: getAvgSessionDuration,
	bounce_rate: getBounceRate,
	pages_per_session: getPagesPerSession,
	// Website Page Performance
	page_performance: getPagePerformance,
	top_landing_pages: getTopLandingPages,
	top_exit_pages: getTopExitPages,
	// Website Marketing
	referral_breakdown: getReferralBreakdown,
	utm_campaign_performance: getUtmCampaignPerformance,
	short_url_clicks: getShortUrlClicks,
	short_url_performance: getShortUrlPerformance,
	// Website Conversion
	website_conversion_funnel: getWebsiteConversionFunnel,
	visit_to_order_rate: getVisitToOrderRate,
	// Website Customer Insights
	new_vs_returning: getNewVsReturning,
	peak_activity: getPeakActivity,
	customer_journey_time: getCustomerJourneyTime,
	traffic_sources: getTrafficSources,
	mobile_desktop_split: getMobileDesktopSplit,
	peak_traffic_hours: getPeakTrafficHours,
	blast_to_site_followup: getBlastToSiteFollowup,
	item_page_to_order_rate: getItemPageToOrderRate,
	promo_messages: getPromoMessages,
};
