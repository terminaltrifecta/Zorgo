import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ArrowUpIcon,
  CreditCard,
  DollarSign,
  Users,
  Utensils,
} from "lucide-react";

interface KPICardsProps {
  totalSales: number;
  averageOrderValue: number;
  totalItems: number;
}

export function KPICards({ totalSales, averageOrderValue, totalItems }: KPICardsProps) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Total Revenue
          </CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            ${totalSales.toLocaleString()}
          </div>
          <div className="flex items-center text-sm text-muted-foreground">
            <ArrowUpIcon className="mr-1 h-4 w-4 text-emerald-500" />
            <span className="text-emerald-500">12%</span>
            <span className="ml-1">from previous period</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Average Order Value
          </CardTitle>
          <CreditCard className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">${averageOrderValue}</div>
          <div className="flex items-center text-sm text-muted-foreground">
            <ArrowUpIcon className="mr-1 h-4 w-4 text-emerald-500" />
            <span className="text-emerald-500">8%</span>
            <span className="ml-1">from previous period</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Total Items Sold
          </CardTitle>
          <Utensils className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {totalItems.toLocaleString()}
          </div>
          <div className="flex items-center text-sm text-muted-foreground">
            <ArrowUpIcon className="mr-1 h-4 w-4 text-emerald-500" />
            <span className="text-emerald-500">18%</span>
            <span className="ml-1">from previous period</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Top Selling Item
          </CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">Placeholder</div>
          <div className="flex items-center text-sm text-muted-foreground">
            <span>320 units sold</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
} 