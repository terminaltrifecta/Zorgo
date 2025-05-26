import { 
  subDays, 
  subMonths, 
  subYears, 
  format, 
  parseISO,
  isValid 
} from 'date-fns';

// TypeScript interfaces
export interface PerformanceTimeseriesDataPoint {
  interval_start_date: string;
  location_id: number;
  location_name: string;
  total_sales: number;
  order_count: number;
  average_order_value: number;
}

export interface ChartDataPoint {
  date: string;
  quantity: number;
  revenue: number;
}

/**
 * Calculate date range based on selected time period using date-fns
 */
export function getDateRange(range: string) {
  const now = new Date();
  const endDate = now.toISOString();
  let startDate: string;

  switch (range) {
    case "week":
      startDate = subDays(now, 7).toISOString();
      break;
    case "month":
      startDate = subMonths(now, 1).toISOString();
      break;
    case "quarter":
      startDate = subMonths(now, 3).toISOString();
      break;
    case "year":
    default:
      startDate = subYears(now, 1).toISOString();
      break;
  }

  return { startDate, endDate };
}

/**
 * Get appropriate interval based on time range
 */
export function getInterval(range: string): string {
  switch (range) {
    case "week":
      return "day";
    case "month":
      return "day";
    case "quarter":
      return "week";
    case "year":
    default:
      return "month";
  }
}

/**
 * Format date based on time range using date-fns
 */
function formatDateByRange(date: Date, range: string): string {
  switch (range) {
    case "week":
      return format(date, 'EEE MMM d'); // "Mon Jan 15"
    case "month":
      return format(date, 'MMM d'); // "Jan 15"
    case "quarter":
      return format(date, 'MMM d'); // "Week of Jan 15"
    case "year":
    default:
      return format(date, 'MMM yy'); // "Jan 2024"
  }
}

/**
 * Parse and sort dates for chronological ordering
 */
function parseAndSortDates(dataPoints: ChartDataPoint[], range: string): ChartDataPoint[] {
  return dataPoints.sort((a, b) => {
    try {
      let dateA: Date, dateB: Date;
      
      if (range === "year") {
        // For "Jan 2024" format
        dateA = new Date(a.date);
        dateB = new Date(b.date);
      } else {
        // For other formats, add current year
        const currentYear = new Date().getFullYear();
        dateA = new Date(a.date.includes(',') ? a.date : `${a.date}, ${currentYear}`);
        dateB = new Date(b.date.includes(',') ? b.date : `${b.date}, ${currentYear}`);
      }
      
      // Validate dates before comparing
      if (!isValid(dateA) || !isValid(dateB)) {
        return a.date.localeCompare(b.date);
      }
      
      return dateA.getTime() - dateB.getTime();
    } catch (error) {
      // Fallback to string comparison
      return a.date.localeCompare(b.date);
    }
  });
}

/**
 * Transform Supabase data to chart format with improved date handling using date-fns
 */
export function transformTimeseriesData(
  data: PerformanceTimeseriesDataPoint[], 
  range: string
): ChartDataPoint[] {
  // Group data by date and sum across all locations
  const groupedData = data.reduce((acc, item) => {
    try {
      // Parse the date using date-fns
      const date = parseISO(item.interval_start_date);
      
      // Validate the parsed date
      if (!isValid(date)) {
        console.warn(`Invalid date: ${item.interval_start_date}`);
        return acc;
      }
      
      // Format date consistently based on the time range
      const formattedDate = formatDateByRange(date, range);
      
      if (!acc[formattedDate]) {
        acc[formattedDate] = {
          date: formattedDate,
          quantity: 0,
          revenue: 0,
        };
      }
      
      const currentEntry = acc[formattedDate];
      if (currentEntry) {
        currentEntry.quantity += item.order_count;
        currentEntry.revenue += item.total_sales;
      }
      
      return acc;
    } catch (error) {
      console.warn(`Error processing date ${item.interval_start_date}:`, error);
      return acc;
    }
  }, {} as Record<string, ChartDataPoint>);

  // Convert to array and sort chronologically
  const dataPoints = Object.values(groupedData);
  return parseAndSortDates(dataPoints, range);
}
