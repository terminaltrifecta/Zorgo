"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Trash2, Edit, Plus } from "lucide-react"

interface Unit {
  id: number
  name: string
  fullName: string
}

const initialUnits: Unit[] = [
  { id: 1, name: "lbs", fullName: "Pounds" },
  { id: 2, name: "kg", fullName: "Kilograms" },
  { id: 3, name: "oz", fullName: "Ounces" },
  { id: 4, name: "each", fullName: "Each" },
  { id: 5, name: "pint", fullName: "Pint" },
]

export function UnitsManagement({ onClose }: { onClose: () => void }) {
  const [units, setUnits] = useState<Unit[]>(initialUnits)
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [formData, setFormData] = useState({ name: "", fullName: "" })

  const handleSave = () => {
    if (editingUnit) {
      setUnits(
        units.map((unit) =>
          unit.id === editingUnit.id ? { ...unit, name: formData.name, fullName: formData.fullName } : unit,
        ),
      )
      setEditingUnit(null)
    } else {
      const newUnit: Unit = {
        id: Math.max(...units.map((u) => u.id)) + 1,
        name: formData.name,
        fullName: formData.fullName,
      }
      setUnits([...units, newUnit])
      setIsCreating(false)
    }
    setFormData({ name: "", fullName: "" })
  }

  const handleEdit = (unit: Unit) => {
    setEditingUnit(unit)
    setFormData({ name: unit.name, fullName: unit.fullName })
  }

  const handleDelete = (unitId: number) => {
    setUnits(units.filter((unit) => unit.id !== unitId))
  }

  const handleCreate = () => {
    setIsCreating(true)
    setFormData({ name: "", fullName: "" })
  }

  const handleCancel = () => {
    setEditingUnit(null)
    setIsCreating(false)
    setFormData({ name: "", fullName: "" })
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Units of Measurement</h3>
        <Button onClick={handleCreate} className="flex items-center space-x-2">
          <Plus className="h-4 w-4" /> <span>Add Unit</span>
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Abbreviation</TableHead>
            <TableHead>Full Name</TableHead>
            <TableHead className="w-24">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {units.map((unit) => (
            <TableRow key={unit.id}>
              <TableCell className="font-medium">{unit.name}</TableCell>
              <TableCell>{unit.fullName}</TableCell>
              <TableCell>
                <div className="flex space-x-2">
                  <Button variant="ghost" size="sm" onClick={() => handleEdit(unit)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(unit.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={!!editingUnit || isCreating} onOpenChange={handleCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingUnit ? "Edit Unit" : "Create New Unit"}</DialogTitle>
            <DialogDescription>
              {editingUnit ? "Update unit information" : "Add a new unit of measurement"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="unit-name">Abbreviation</Label>
              <Input
                id="unit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., lbs, kg, oz"
              />
            </div>
            <div>
              <Label htmlFor="unit-fullname">Full Name</Label>
              <Input
                id="unit-fullname"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="e.g., Pounds, Kilograms, Ounces"
              />
            </div>
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={handleCancel}>
                Cancel
              </Button>
              <Button onClick={handleSave}>{editingUnit ? "Update" : "Create"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
} 