"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, Users, MapPin } from "lucide-react"

// Type assertion wrapper to fix React 19 compatibility
const IconWrapper = ({ icon: Icon, ...props }: { icon: any; [key: string]: any }) => {
  return <Icon {...props} />
}

interface Shift {
  id: string
  title: string
  startTime: number // 24-hour format (0-23)
  endTime: number
  duration: number
  employees: string[]
  role: string
  location: string
  color: string
}

const mockShifts: Record<string, Shift[]> = {
  Monday: [
    {
      id: "1",
      title: "Morning Prep",
      startTime: 6,
      endTime: 10,
      duration: 4,
      employees: ["Emma Carter", "Liam Bennett"],
      role: "Kitchen Staff",
      location: "Kitchen",
      color: "from-violet-500 to-violet-600",
    },
    {
      id: "2",
      title: "Lunch Service",
      startTime: 11,
      endTime: 15,
      duration: 4,
      employees: ["Owen Foster", "Lily Evans", "Chloe Davis"],
      role: "Service Team",
      location: "Main Dining",
      color: "from-purple-500 to-purple-600",
    },
    {
      id: "3",
      title: "Dinner Service",
      startTime: 17,
      endTime: 22,
      duration: 5,
      employees: ["Emma Carter", "Liam Bennett", "Owen Foster"],
      role: "Full Team",
      location: "All Areas",
      color: "from-indigo-500 to-indigo-600",
    },
  ],
  Tuesday: [
    {
      id: "4",
      title: "Brunch Shift",
      startTime: 9,
      endTime: 14,
      duration: 5,
      employees: ["Lily Evans", "Chloe Davis"],
      role: "Service Team",
      location: "Main Dining",
      color: "from-pink-500 to-pink-600",
    },
  ],
  Wednesday: [],
  Thursday: [
    {
      id: "5",
      title: "Happy Hour",
      startTime: 16,
      endTime: 19,
      duration: 3,
      employees: ["Chloe Davis"],
      role: "Bartender",
      location: "Bar Area",
      color: "from-amber-500 to-amber-600",
    },
  ],
  Friday: [
    {
      id: "6",
      title: "Weekend Prep",
      startTime: 8,
      endTime: 12,
      duration: 4,
      employees: ["Emma Carter", "Liam Bennett"],
      role: "Kitchen Staff",
      location: "Kitchen",
      color: "from-blue-500 to-blue-600",
    },
    {
      id: "7",
      title: "Dinner Rush",
      startTime: 18,
      endTime: 23,
      duration: 5,
      employees: ["All Staff"],
      role: "Full Team",
      location: "All Areas",
      color: "from-red-500 to-red-600",
    },
  ],
  Saturday: [],
  Sunday: [],
}

export function ShiftTimeline() {
  const [selectedDay, setSelectedDay] = useState("Monday")
  const [hoveredShift, setHoveredShift] = useState<string | null>(null)

  const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
  const hours = Array.from({ length: 24 }, (_, i) => i)

  const getShiftPosition = (startTime: number, duration: number) => {
    const startPercent = (startTime / 24) * 100
    const widthPercent = (duration / 24) * 100
    return { left: `${startPercent}%`, width: `${widthPercent}%` }
  }

  // Get shifts for selected day with null safety
  const selectedDayShifts = mockShifts[selectedDay] || []

  return (
    <Card className="bg-white border border-gray-200 shadow-sm">
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-2xl font-semibold text-gray-900">Weekly Shift Schedule</h3>
            <p className="text-gray-500 mt-2">Manage your team&apos;s schedule across the week</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm text-gray-500">Live Schedule</span>
          </div>
        </div>

        {/* Day Selector */}
        <div className="flex gap-3 mb-8 overflow-x-auto pb-2">
          {daysOfWeek.map((day) => {
            const dayShifts = mockShifts[day] || []
            return (
              <motion.button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`px-6 py-3 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                  selectedDay === day
                    ? "bg-violet-600 text-white shadow-md"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {day}
                {dayShifts.length > 0 && (
                  <Badge className="ml-2 bg-white/20 text-white text-xs">{dayShifts.length}</Badge>
                )}
              </motion.button>
            )
          })}
        </div>

        {/* 24-Hour Timeline */}
        <div className="relative">
          {/* Hour markers */}
          <div className="flex justify-between text-sm text-gray-400 mb-4 px-2">
            {[0, 6, 12, 18, 24].map((hour) => (
              <span key={hour} className="font-mono">
                {hour === 24 ? "00" : hour.toString().padStart(2, "00")}:00
              </span>
            ))}
          </div>

          {/* Timeline background */}
          <div className="relative h-96 bg-gray-50 rounded-xl border border-gray-200">
            {/* Hour grid lines */}
            {hours.map((hour) => (
              <div
                key={hour}
                className="absolute top-0 bottom-0 border-l border-gray-200"
                style={{ left: `${(hour / 24) * 100}%` }}
              />
            ))}

            {/* Shifts */}
            <AnimatePresence>
              {selectedDayShifts.map((shift, index) => {
                const shiftTop = 8 + index * 28;
                const isNearBottom = shiftTop > 50; // If shift is in bottom half, show tooltip above
                
                return (
                  <motion.div
                    key={shift.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ delay: index * 0.1 }}
                    className={`absolute bg-gradient-to-r ${shift.color} rounded-lg shadow-md cursor-pointer transform transition-all duration-200 hover:scale-105 hover:shadow-lg`}
                    style={{
                      ...getShiftPosition(shift.startTime, shift.duration),
                      top: `${shiftTop}%`,
                      height: "25%",
                      zIndex: hoveredShift === shift.id ? 10 : 1,
                    }}
                    onMouseEnter={() => setHoveredShift(shift.id)}
                    onMouseLeave={() => setHoveredShift(null)}
                  >
                    <div className="p-5 h-full flex flex-col justify-center text-white">
                      <div className="flex items-center justify-between mb-3">
                        <p className="font-semibold text-lg truncate pr-2">{shift.title}</p>
                        <div className="flex items-center gap-1 text-sm opacity-90 shrink-0">
                          <IconWrapper icon={Users} className="w-4 h-4" />
                          {Array.isArray(shift.employees) ? shift.employees.length : 1}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-sm opacity-90 flex items-center gap-2">
                          <IconWrapper icon={Clock} className="w-4 h-4" />
                          {shift.startTime}:00 - {shift.endTime}:00
                        </p>
                        <p className="text-sm opacity-90 font-medium">{shift.role}</p>
                      </div>
                    </div>

                    {/* Hover tooltip */}
                    {hoveredShift === shift.id && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className={`absolute left-0 p-4 bg-white rounded-lg shadow-xl border border-gray-200 z-20 min-w-72 ${
                          isNearBottom ? 'bottom-full mb-2' : 'top-full mt-2'
                        }`}
                      >
                        <h4 className="font-semibold text-gray-900 mb-3">{shift.title}</h4>
                        <div className="space-y-2 text-sm text-gray-600">
                          <div className="flex items-center gap-2">
                            <IconWrapper icon={Clock} className="w-4 h-4" />
                            <span>
                              {shift.startTime}:00 - {shift.endTime}:00 ({shift.duration}h)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <IconWrapper icon={MapPin} className="w-4 h-4" />
                            <span>{shift.location}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <IconWrapper icon={Users} className="w-4 h-4" />
                            <span>{Array.isArray(shift.employees) ? shift.employees.join(", ") : shift.employees}</span>
                          </div>
                          <Badge variant="secondary" className="mt-2">
                            {shift.role}
                          </Badge>
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {/* Empty state */}
            {selectedDayShifts.length === 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 flex items-center justify-center"
              >
                <div className="text-center text-gray-400">
                  <IconWrapper icon={Clock} className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="text-base font-medium">No shifts scheduled for {selectedDay}</p>
                  <p className="text-sm mt-1">Click &quot;Create New Shift&quot; to add one</p>
                </div>
              </motion.div>
            )}
          </div>
        </div>

        {/* Quick stats */}
        <div className="flex justify-between items-center mt-6 pt-6 border-t border-gray-200">
          <div className="flex gap-8 text-sm text-gray-600">
            <span>
              Total Shifts: <strong className="text-violet-600">{selectedDayShifts.length}</strong>
            </span>
            <span>
              Total Hours:{" "}
              <strong className="text-violet-600">
                {selectedDayShifts.reduce((acc, shift) => acc + shift.duration, 0)}h
              </strong>
            </span>
            <span>
              Staff Assigned:{" "}
              <strong className="text-violet-600">
                {
                  new Set(
                    selectedDayShifts.flatMap((shift) =>
                      Array.isArray(shift.employees) ? shift.employees : [shift.employees],
                    ),
                  ).size
                }
              </strong>
            </span>
          </div>
        </div>
      </div>
    </Card>
  )
} 