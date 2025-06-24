"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Trash2, Edit, Plus, Phone, Mail, MapPin } from "lucide-react"

interface Supplier {
  id: number
  name: string
  contactName: string
  phone: string
  email: string
  address: string
  city: string
  state: string
  zipCode: string
}

const initialSuppliers: Supplier[] = [
  {
    id: 1,
    name: "Fresh Farm Co",
    contactName: "John Smith",
    phone: "555-0123",
    email: "john@freshfarm.com",
    address: "123 Farm Rd",
    city: "Farmville",
    state: "CA",
    zipCode: "90210",
  },
  {
    id: 2,
    name: "Valley Produce",
    contactName: "Sarah Johnson",
    phone: "555-0456",
    email: "sarah@valleyproduce.com",
    address: "456 Valley St",
    city: "Valley City",
    state: "CA",
    zipCode: "90211",
  },
  {
    id: 3,
    name: "Prime Meats Ltd",
    contactName: "Mike Wilson",
    phone: "555-0789",
    email: "mike@primemeats.com",
    address: "789 Meat Ave",
    city: "Meattown",
    state: "CA",
    zipCode: "90212",
  },
  {
    id: 4,
    name: "Dairy Fresh",
    contactName: "Lisa Brown",
    phone: "555-0321",
    email: "lisa@dairyfresh.com",
    address: "321 Dairy Ln",
    city: "Dairy City",
    state: "CA",
    zipCode: "90213",
  },
]

export function SuppliersManagement({ onClose }: { onClose: () => void }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    contactName: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
  })

  const handleSave = () => {
    if (editingSupplier) {
      setSuppliers(
        suppliers.map((supplier) => (supplier.id === editingSupplier.id ? { ...supplier, ...formData } : supplier)),
      )
      setEditingSupplier(null)
    } else {
      const newSupplier: Supplier = {
        id: Math.max(...suppliers.map((s) => s.id)) + 1,
        ...formData,
      }
      setSuppliers([...suppliers, newSupplier])
      setIsCreating(false)
    }
    resetForm()
  }

  const resetForm = () => {
    setFormData({
      name: "",
      contactName: "",
      phone: "",
      email: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
    })
  }

  const handleEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier)
    setFormData({
      name: supplier.name,
      contactName: supplier.contactName,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      city: supplier.city,
      state: supplier.state,
      zipCode: supplier.zipCode,
    })
  }

  const handleDelete = (supplierId: number) => {
    setSuppliers(suppliers.filter((supplier) => supplier.id !== supplierId))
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

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Supplier Management</h3>
        <Button onClick={handleCreate} className="flex items-center space-x-2">
          <Plus className="h-4 w-4" /> <span>Add Supplier</span>
        </Button>
      </div>

      <div className="max-h-96 overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Supplier Name</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Location</TableHead>
              <TableHead className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.map((supplier) => (
              <TableRow key={supplier.id}>
                <TableCell className="font-medium">{supplier.name}</TableCell>
                <TableCell>{supplier.contactName}</TableCell>
                <TableCell>
                  <div className="flex items-center space-x-1">
                    <Phone className="h-3 w-3" /> <span className="text-sm">{supplier.phone}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center space-x-1">
                    <Mail className="h-3 w-3" /> <span className="text-sm">{supplier.email}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center space-x-1">
                    <MapPin className="h-3 w-3" />
                    <span className="text-sm">
                      {supplier.city}, {supplier.state}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex space-x-2">
                    <Button variant="ghost" size="sm" onClick={() => handleEdit(supplier)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(supplier.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editingSupplier || isCreating} onOpenChange={handleCancel}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingSupplier ? "Edit Supplier" : "Create New Supplier"}</DialogTitle>
            <DialogDescription>
              {editingSupplier ? "Update supplier information" : "Add a new supplier to your database"}
            </DialogDescription>
          </DialogHeader>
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
              <Label htmlFor="contact-name">Contact Name</Label>
              <Input
                id="contact-name"
                value={formData.contactName}
                onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                placeholder="Contact person"
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="555-0123"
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
            <div className="col-span-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Street address"
              />
            </div>
            <div>
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="City"
              />
            </div>
            <div>
              <Label htmlFor="state">State</Label>
              <Input
                id="state"
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                placeholder="State"
              />
            </div>
            <div>
              <Label htmlFor="zipcode">Zip Code</Label>
              <Input
                id="zipcode"
                value={formData.zipCode}
                onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                placeholder="12345"
              />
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

      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
} 