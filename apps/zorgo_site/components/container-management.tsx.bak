"use client"

import type React from "react"

import { useState } from "react"
import { Plus, Edit, Trash2, Search, ContainerIcon, Eye, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface Container {
  id: number
  name: string
  type: string
  capacity: number
  unit: string
  material: string
  is_active: boolean
  notes?: string
  last_used?: Date
  location?: string
}

const mockContainers: Container[] = [
  {
    id: 1,
    name: "Large Prep Bowl",
    type: "Bowl",
    capacity: 5000,
    unit: "ml",
    material: "Stainless Steel",
    is_active: true,
    notes: "For large batch prep work",
    last_used: new Date("2024-06-22"),
    location: "Prep Station 1",
  },
  {
    id: 2,
    name: "Medium Storage Container",
    type: "Container",
    capacity: 2000,
    unit: "ml",
    material: "Plastic",
    is_active: true,
    notes: "General storage container",
    last_used: new Date("2024-06-21"),
    location: "Walk-in Cooler",
  },
  {
    id: 3,
    name: "Small Portion Cup",
    type: "Cup",
    capacity: 120,
    unit: "ml",
    material: "Plastic",
    is_active: true,
    notes: "For sauce portions",
    last_used: new Date("2024-06-22"),
    location: "Service Line",
  },
  {
    id: 4,
    name: "Pizza Pan",
    type: "Pan",
    capacity: 1,
    unit: "pizza",
    material: "Aluminum",
    is_active: true,
    notes: "12-inch pizza pan",
    last_used: new Date("2024-06-22"),
    location: "Pizza Station",
  },
  {
    id: 5,
    name: "Salad Bowl",
    type: "Bowl",
    capacity: 500,
    unit: "ml",
    material: "Ceramic",
    is_active: false,
    notes: "Currently out of service - cracked",
    last_used: new Date("2024-06-15"),
    location: "Storage",
  },
  {
    id: 6,
    name: "Sauce Bottle",
    type: "Bottle",
    capacity: 250,
    unit: "ml",
    material: "Glass",
    is_active: true,
    notes: "For house-made dressings",
    last_used: new Date("2024-06-22"),
    location: "Cold Station",
  },
]

function ContainerForm({
  mode,
  initialData,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit"
  initialData?: Container
  onSubmit: (data: any) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialData?.name || "")
  const [type, setType] = useState(initialData?.type || "")
  const [capacity, setCapacity] = useState(initialData?.capacity?.toString() || "")
  const [unit, setUnit] = useState(initialData?.unit || "ml")
  const [material, setMaterial] = useState(initialData?.material || "")
  const [isActive, setIsActive] = useState(initialData?.is_active ?? true)
  const [notes, setNotes] = useState(initialData?.notes || "")
  const [location, setLocation] = useState(initialData?.location || "")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      id: initialData?.id,
      name,
      type,
      capacity: Number.parseFloat(capacity),
      unit,
      material,
      is_active: isActive,
      notes,
      location,
      last_used: initialData?.last_used || new Date(),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="container-name">Container Name</Label>
        <Input
          id="container-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Large Prep Bowl"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="container-type">Type</Label>
          <Select value={type} onValueChange={setType} required>
            <SelectTrigger>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Bowl">Bowl</SelectItem>
              <SelectItem value="Container">Container</SelectItem>
              <SelectItem value="Cup">Cup</SelectItem>
              <SelectItem value="Pan">Pan</SelectItem>
              <SelectItem value="Tray">Tray</SelectItem>
              <SelectItem value="Bottle">Bottle</SelectItem>
              <SelectItem value="Pitcher">Pitcher</SelectItem>
              <SelectItem value="Plate">Plate</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="material">Material</Label>
          <Select value={material} onValueChange={setMaterial} required>
            <SelectTrigger>
              <SelectValue placeholder="Select material" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Stainless Steel">Stainless Steel</SelectItem>
              <SelectItem value="Plastic">Plastic</SelectItem>
              <SelectItem value="Glass">Glass</SelectItem>
              <SelectItem value="Ceramic">Ceramic</SelectItem>
              <SelectItem value="Aluminum">Aluminum</SelectItem>
              <SelectItem value="Silicone">Silicone</SelectItem>
              <SelectItem value="Wood">Wood</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="capacity">Capacity</Label>
          <Input
            id="capacity"
            type="number"
            step="0.1"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="Enter capacity"
            required
          />
        </div>
        <div>
          <Label htmlFor="unit">Unit</Label>
          <Select value={unit} onValueChange={setUnit}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ml">Milliliters (ml)</SelectItem>
              <SelectItem value="l">Liters (l)</SelectItem>
              <SelectItem value="oz">Ounces (oz)</SelectItem>
              <SelectItem value="cups">Cups</SelectItem>
              <SelectItem value="servings">Servings</SelectItem>
              <SelectItem value="pieces">Pieces</SelectItem>
              <SelectItem value="pizza">Pizza</SelectItem>
              <SelectItem value="portions">Portions</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="location">Location</Label>
        <Select value={location} onValueChange={setLocation}>
          <SelectTrigger>
            <SelectValue placeholder="Select location" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Prep Station 1">Prep Station 1</SelectItem>
            <SelectItem value="Prep Station 2">Prep Station 2</SelectItem>
            <SelectItem value="Pizza Station">Pizza Station</SelectItem>
            <SelectItem value="Cold Station">Cold Station</SelectItem>
            <SelectItem value="Service Line">Service Line</SelectItem>
            <SelectItem value="Walk-in Cooler">Walk-in Cooler</SelectItem>
            <SelectItem value="Dry Storage">Dry Storage</SelectItem>
            <SelectItem value="Dish Pit">Dish Pit</SelectItem>
            <SelectItem value="Storage">Storage</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded"
          />
          <span>Active Container</span>
        </Label>
        <p className="text-xs text-gray-500 mt-1">Inactive containers won't be available for selection</p>
      </div>

      <div>
        <Label htmlFor="container-notes">Notes (Optional)</Label>
        <Textarea
          id="container-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Additional notes about this container..."
          rows={3}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white">
          {mode === "create" ? "Add Container" : "Update Container"}
        </Button>
      </div>
    </form>
  )
}

function ContainerDetailModal({
  container,
  isOpen,
  onClose,
  onEdit,
}: {
  container: Container | null
  isOpen: boolean
  onClose: () => void
  onEdit: (container: Container) => void
}) {
  if (!container) return null

  const formatCapacity = (capacity: number, unit: string) => {
    if (unit === "ml" && capacity >= 1000) {
      return `${(capacity / 1000).toFixed(1)}L`
    }
    return `${capacity}${unit}`
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center space-x-2">
              <ContainerIcon className="h-5 w-5" />
              <span>{container.name}</span>
            </DialogTitle>
            <div className="flex items-center space-x-2">
              <Button variant="outline" size="sm" onClick={() => onEdit(container)}>
                <Edit className="h-4 w-4 mr-1" />
                Edit
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Type</Label>
              <Badge variant="outline">{container.type}</Badge>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Material</Label>
              <p className="text-base">{container.material}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium text-gray-500">Capacity</Label>
              <p className="text-base">{formatCapacity(container.capacity, container.unit)}</p>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-500">Status</Label>
              <Badge variant={container.is_active ? "outline" : "destructive"}>
                {container.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
          </div>
          {container.location && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Current Location</Label>
              <p className="text-base">{container.location}</p>
            </div>
          )}
          {container.last_used && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Last Used</Label>
              <p className="text-base">{container.last_used.toLocaleDateString()}</p>
            </div>
          )}
          {container.notes && (
            <div>
              <Label className="text-sm font-medium text-gray-500">Notes</Label>
              <p className="text-base">{container.notes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function ContainerManagement({ onClose }: { onClose: () => void }) {
  const [containers, setContainers] = useState<Container[]>(mockContainers)
  const [searchTerm, setSearchTerm] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [selectedContainer, setSelectedContainer] = useState<Container | null>(null)
  const [formModal, setFormModal] = useState<{ mode: "create" | "edit"; data?: Container } | null>(null)

  // Get unique types for filter
  const containerTypes = Array.from(new Set(containers.map((container) => container.type)))

  // Filter containers
  const filteredContainers = containers.filter((container) => {
    const matchesSearch = container.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = typeFilter === "all" || container.type === typeFilter
    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "active"
          ? container.is_active
          : statusFilter === "inactive"
            ? !container.is_active
            : true
    return matchesSearch && matchesType && matchesStatus
  })

  const handleEdit = (container: Container) => {
    setSelectedContainer(null)
    setFormModal({ mode: "edit", data: container })
  }

  const handleDelete = (containerId: number) => {
    setContainers(containers.filter((container) => container.id !== containerId))
  }

  const handleFormSubmit = (data: any) => {
    if (formModal?.mode === "create") {
      const newContainer: Container = {
        ...data,
        id: Math.max(...containers.map((c) => c.id)) + 1,
      }
      setContainers([...containers, newContainer])
    } else {
      setContainers(containers.map((container) => (container.id === data.id ? { ...container, ...data } : container)))
    }
    setFormModal(null)
  }

  const formatCapacity = (capacity: number, unit: string) => {
    if (unit === "ml" && capacity >= 1000) {
      return `${(capacity / 1000).toFixed(1)}L`
    }
    return `${capacity}${unit}`
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Container Management</h3>
          <p className="text-gray-600">Manage containers for portion control and prep organization</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            className="bg-purple-600 hover:bg-purple-700 text-white"
            onClick={() => setFormModal({ mode: "create" })}
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Container
          </Button>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex items-center space-x-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search containers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {containerTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(value: "all" | "active" | "inactive") => setStatusFilter(value)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active Only</SelectItem>
            <SelectItem value="inactive">Inactive Only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Containers Table */}
      <Card>
        {filteredContainers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4">
            <div className="rounded-full bg-gray-100 p-6 mb-4">
              <ContainerIcon className="h-12 w-12 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No containers found</h3>
            <p className="text-gray-500 text-center mb-6 max-w-md">
              {searchTerm || typeFilter !== "all" || statusFilter !== "all"
                ? "No containers match your current filters. Try adjusting your search criteria."
                : "Add containers to help with portion control and prep organization."}
            </p>
            <Button
              onClick={() => setFormModal({ mode: "create" })}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add First Container
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-1/4">Container Name</TableHead>
                <TableHead className="w-1/6">Type</TableHead>
                <TableHead className="w-1/6">Capacity</TableHead>
                <TableHead className="w-1/6">Location</TableHead>
                <TableHead className="w-1/6">Status</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredContainers.map((container) => (
                <TableRow
                  key={container.id}
                  className="hover:bg-purple-50 transition-colors cursor-pointer"
                  onClick={() => setSelectedContainer(container)}
                >
                  <TableCell className="font-medium text-base">{container.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{container.type}</Badge>
                  </TableCell>
                  <TableCell className="text-gray-600">{formatCapacity(container.capacity, container.unit)}</TableCell>
                  <TableCell className="text-gray-600">{container.location || "Not assigned"}</TableCell>
                  <TableCell>
                    <Badge variant={container.is_active ? "outline" : "destructive"}>
                      {container.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">Open menu</span>
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 5v.01M12 12v.01M12 19v.01"
                            />
                          </svg>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setSelectedContainer(container)}>
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleEdit(container)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Edit Container
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDelete(container.id)} className="text-red-600">
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Container Detail Modal */}
      <ContainerDetailModal
        container={selectedContainer}
        isOpen={!!selectedContainer}
        onClose={() => setSelectedContainer(null)}
        onEdit={handleEdit}
      />

      {/* Container Form Modal */}
      <Dialog open={!!formModal} onOpenChange={() => setFormModal(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{formModal?.mode === "create" ? "Add New Container" : "Edit Container"}</DialogTitle>
            <DialogDescription>
              {formModal?.mode === "create"
                ? "Add a new container for portion control and organization"
                : "Update container information"}
            </DialogDescription>
          </DialogHeader>
          {formModal && (
            <ContainerForm
              mode={formModal.mode}
              initialData={formModal.data}
              onSubmit={handleFormSubmit}
              onCancel={() => setFormModal(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
