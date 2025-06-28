"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { MoreHorizontal, Edit, Plus, Phone, Mail, MapPin, Trash2 } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"

interface Supplier {
  id: number
  name: string
  email?: string
  phone_number?: string
  location: string
  categories: string[]
  created_at: Date
  updated_at: Date
}

const initialSuppliers: Supplier[] = [
  {
    id: 1,
    name: "Fresh Farm Co",
    email: "john@freshfarm.com",
    phone_number: "555-0123",
    location: "Farmville",
    categories: ["Vegetables", "Fruits", "Herbs"],
    created_at: new Date(),
    updated_at: new Date(),
  },
  {
    id: 2,
    name: "Valley Produce",
    email: "sarah@valleyproduce.com",
    phone_number: "555-0456",
    location: "Valley City",
    categories: ["Vegetables", "Dairy"],
    created_at: new Date(),
    updated_at: new Date(),
  },
  {
    id: 3,
    name: "Prime Meats Ltd",
    email: "mike@primemeats.com",
    phone_number: "555-0789",
    location: "Meat District",
    categories: ["Meat", "Poultry", "Seafood"],
    created_at: new Date(),
    updated_at: new Date(),
  },
  {
    id: 4,
    name: "Dairy Fresh",
    email: "lisa@dairyfresh.com",
    phone_number: "555-0321",
    location: "Dairy City",
    categories: ["Dairy", "Eggs"],
    created_at: new Date(),
    updated_at: new Date(),
  },
]

const availableCategories = [
  "Vegetables",
  "Fruits",
  "Herbs",
  "Meat",
  "Poultry",
  "Seafood",
  "Dairy",
  "Eggs",
  "Grains",
  "Spices",
]

export function SuppliersManagement({
  onClose,
  onDeleteConfirm,
}: {
  onClose: () => void
  onDeleteConfirm: (supplier: Supplier) => void
}) {
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone_number: "",
    location: "",
    categories: [] as string[],
  })

  const handleSave = () => {
    if (editingSupplier) {
      setSuppliers(
        suppliers.map((supplier) =>
          supplier.id === editingSupplier.id ? { ...supplier, ...formData, updated_at: new Date() } : supplier,
        ),
      )
      setEditingSupplier(null)
    } else {
      const newSupplier: Supplier = {
        id: Math.max(...suppliers.map((s) => s.id)) + 1,
        ...formData,
        created_at: new Date(),
        updated_at: new Date(),
      } as Supplier
      setSuppliers([...suppliers, newSupplier])
      setIsCreating(false)
    }
    resetForm()
  }

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      phone_number: "",
      location: "",
      categories: [],
    })
  }

  const handleEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier)
    setFormData({
      name: supplier.name,
      email: supplier.email || "",
      phone_number: supplier.phone_number || "",
      location: supplier.location,
      categories: supplier.categories || [],
    })
  }

  const handleDelete = (supplier: Supplier) => {
    onDeleteConfirm(supplier)
  }

  const handleCreate = () => {
    setIsCreating(true)
    resetForm()
  }

  const handleCancel = () => {
    setEditingSupplier(null)
    setIsCreating(false)
    resetForm()
  }

  const toggleCategory = (category: string) => {
    setFormData((prev) => ({
      ...prev,
      categories: prev.categories.includes(category)
        ? prev.categories.filter((c) => c !== category)
        : [...prev.categories, category],
    }))
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Supplier Management</h3>
        <Button onClick={handleCreate} className="flex items-center space-x-2">
          <Plus className="h-4 w-4" />
          <span>Add Supplier</span>
        </Button>
      </div>

      <div className="max-h-96 overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Supplier Name</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Categories</TableHead>
              <TableHead className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.map((supplier) => (
              <TableRow key={supplier.id}>
                <TableCell className="font-medium">{supplier.name}</TableCell>
                <TableCell>
                  <div className="space-y-1">
                    {supplier.email && (
                      <div className="flex items-center space-x-1 text-sm">
                        <Mail className="h-3 w-3" />
                        <span>{supplier.email}</span>
                      </div>
                    )}
                    {supplier.phone_number && (
                      <div className="flex items-center space-x-1 text-sm">
                        <Phone className="h-3 w-3" />
                        <span>{supplier.phone_number}</span>
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center space-x-1">
                    <MapPin className="h-3 w-3" />
                    <span className="text-sm">{supplier.location}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {supplier.categories.slice(0, 2).map((category) => (
                      <Badge key={category} variant="outline" className="text-xs">
                        {category}
                      </Badge>
                    ))}
                    {supplier.categories.length > 2 && (
                      <Badge variant="outline" className="text-xs">
                        +{supplier.categories.length - 2}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEdit(supplier)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit Supplier
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDelete(supplier)}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete Supplier
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Edit/Create Form Modal */}
      <Dialog open={!!editingSupplier || isCreating} onOpenChange={handleCancel}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingSupplier ? "Edit Supplier" : "Create New Supplier"}</DialogTitle>
            <DialogDescription>
              {editingSupplier ? "Update supplier information" : "Add a new supplier to your database"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="supplier-name">Supplier Name</Label>
                <Input
                  id="supplier-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Company name"
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="contact@supplier.com"
                />
              </div>
              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                  placeholder="555-0123"
                />
              </div>
              <div>
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="City, State"
                />
              </div>
            </div>

            <div>
              <Label>Categories</Label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {availableCategories.map((category) => (
                  <div key={category} className="flex items-center space-x-2">
                    <Checkbox
                      id={`category-${category}`}
                      checked={formData.categories.includes(category)}
                      onCheckedChange={() => toggleCategory(category)}
                    />
                    <Label htmlFor={`category-${category}`} className="text-sm">
                      {category}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end space-x-2 mt-4">
            <Button variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button onClick={handleSave}>{editingSupplier ? "Update" : "Create"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
