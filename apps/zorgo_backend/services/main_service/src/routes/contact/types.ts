export interface FoodTruckQuoteBody {
  type: "foodTruckInquiry"
  firstName: string
  lastName: string
  email: string
  phone: string
  eventType: string
  eventDate: string
  startTime: string
  endTime: string
  eventLocation: string
  guests: number
  addOns: string[]
  extraHours: number
  estimatedTotalCents: number
  estimatedTotalDollars: number
  notes: string
}
