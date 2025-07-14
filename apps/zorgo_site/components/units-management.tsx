"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Trash2, Edit, Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface Unit {
  id: number
  name: string
  abbreviation: string
  unit_type: "MASS" | "VOLUME" | "COUNT"
}

const fetchUnits = async (): Promise<Unit[]> => {
  // Mock implementation - replace with actual API call
  return new Promise((resolve) => {
    setTimeout(() => {
      const mockUnits: Unit[] = [
        { id: 1, name: "Pounds", abbreviation: "lbs", unit_type: "MASS" },
        { id: 2, name: "Kilograms", abbreviation: "kg", unit_type: "MASS" },
        { id: 3, name: "Ounces", abbreviation: "oz", unit_type: "MASS" },
        { id: 4, name: "Each", abbreviation: "each", unit_type: "COUNT" },
        { id: 5, name: "Pint", abbreviation: "pint", unit_type: "VOLUME" },
      ]
      resolve(mockUnits)
    }, 500)
  })
}

export function UnitsManagement({ onClose }: { onClose: () => void }) {
  const [units, setUnits] = useState<Unit[]>([])

  useEffect(() => {
    const loadUnits = async () => {
      try {
        const unitsData = await fetchUnits()
        setUnits(unitsData)
      } catch (error) {
        console.error("Error loading units:", error)
      }
    }
    loadUnits()
  }, [])

  const [editingUnit, setEditingUnit] = useState<Unit | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    abbreviation: "",
    unit_type: "MASS" as "MASS" | "VOLUME" | "COUNT",
  })

  const handleSave = () => {
    if (editingUnit) {
      setUnits(
        units.map((unit) =>
          unit.id === editingUnit.id
            ? { ...unit, name: formData.name, abbreviation: formData.abbreviation, unit_type: formData.unit_type }
            : unit,
        ),
      )
      setEditingUnit(null)
    } else {
      const newUnit: Unit = {
        id: Math.max(...units.map((u) => u.id)) + 1,
        name: formData.name,
        abbreviation: formData.abbreviation,
        unit_type: formData.unit_type,
      }
      setUnits([...units, newUnit])
      setIsCreating(false)
    }
    setFormData({ name: "", abbreviation: "", unit_type: "MASS" })
  }

  const handleEdit = (unit: Unit) => {
    setEditingUnit(unit)
    setFormData({ name: unit.name, abbreviation: unit.abbreviation, unit_type: unit.unit_type })
  }

  const handleDelete = (unitId: number) => {
    setUnits(units.filter((unit) => unit.id !== unitId))
  }

  const handleCreate = () => {
    setIsCreating(true)
    setFormData({ name: "", abbreviation: "", unit_type: "MASS" })
  }

  const handleCancel = () => {
    setEditingUnit(null)
    setIsCreating(false)
    setFormData({ name: "", abbreviation: "", unit_type: "MASS" })
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Units of Measurement</h3>
        <Button onClick={handleCreate} className="flex items-center space-x-2">
          <Plus className="h-4 w-4" />
          <span>Add Unit</span>
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Abbreviation</TableHead>
            <TableHead>Full Name</TableHead>
            <TableHead>Unit Type</TableHead>
            <TableHead className="w-24">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {units.map((unit) => (
            <TableRow key={unit.id}>
              <TableCell className="font-medium">{unit.abbreviation}</TableCell>
              <TableCell>{unit.name}</TableCell>
              <TableCell>
                <Badge variant="outline">{unit.unit_type}</Badge>
              </TableCell>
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

      {/* Edit/Create Form Modal */}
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
                value={formData.abbreviation}
                onChange={(e) => setFormData({ ...formData, abbreviation: e.target.value })}
                placeholder="e.g., lbs, kg, oz"
              />
            </div>
            <div>
              <Label htmlFor="unit-fullname">Full Name</Label>
              <Input
                id="unit-fullname"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Pounds, Kilograms, Ounces"
              />
            </div>
            <div>
              <Label htmlFor="unit-type">Unit Type</Label>
              <Select
                value={formData.unit_type}
                onValueChange={(value: "MASS" | "VOLUME" | "COUNT") => setFormData({ ...formData, unit_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MASS">Mass</SelectItem>
                  <SelectItem value="VOLUME">Volume</SelectItem>
                  <SelectItem value="COUNT">Count</SelectItem>
                </SelectContent>
              </Select>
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
