"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"

interface Rule {
  group_name: string
  category_id: number | null
  min_selection: number
  max_selection: number
  included_quantity: number
  component_options: number[]
}

interface CreateBaseItemFormProps {
  onSubmit: (data: {
    name: string
    category_id: number | null
    rules: Rule[]
  }) => void
  onCancel: () => void
}

export function CreateBaseItemForm({ onSubmit, onCancel }: CreateBaseItemFormProps) {
  const [name, setName] = useState("")
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [rules, setRules] = useState<Rule[]>([])
  const [categories, setCategories] = useState<Array<{ id: number, name: string }>>([])
  const [components, setComponents] = useState<Array<{ id: number, name: string }>>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch categories
        const { data: categoryData } = await supabase
          .schema('staging')
          .from('categories')
          .select('category_id, name')
          .eq('franchise_id', 3)

        if (categoryData) {
          setCategories(categoryData.map(c => ({ id: c.category_id, name: c.name })))
        }

        // Fetch components
        const { data: componentData } = await supabase
          .schema('staging')
          .from('components')
          .select('id, name')
          .eq('franchise_id', 3)

        if (componentData) {
          setComponents(componentData)
        }
      } finally {
        setIsLoading(false)
      }
    }
    fetchData()
  }, [])

  const addRule = () => {
    const newRule: Rule = {
      group_name: "",
      category_id: null,
      min_selection: 1,
      max_selection: 1,
      included_quantity: 0,
      component_options: []
    }
    setRules([...rules, newRule])
  }

  const updateRule = (index: number, field: keyof Rule, value: any) => {
    const newRules = [...rules]
    if (newRules[index] !== undefined) {
      newRules[index] = { ...newRules[index], [field]: value as string }
    }
    setRules(newRules)
  }

  const removeRule = (index: number) => {
    setRules(rules.filter((_, i) => i !== index))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      name,
      category_id: categoryId,
      rules
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-gray-500">Loading categories and components...</div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="base-item-name">Base Item Name</Label>
          <Input
            id="base-item-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Gyro, Bowl, Salad"
            required
          />
        </div>

        <div>
          <Label htmlFor="base-item-category">Category</Label>
          <Select value={categoryId?.toString() || "placeholder"} onValueChange={(val) => setCategoryId(val === "placeholder" ? null : Number(val))}>
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="placeholder" disabled>Select category</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id.toString()}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <Label className="text-lg font-medium">Selection Rules</Label>
          <Button type="button" onClick={addRule} variant="outline" size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Add Rule
          </Button>
        </div>

        <div className="space-y-4">
          {rules.map((rule, index) => (
            <Card key={index} className="p-4">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <Label>Group Name</Label>
                  <Input
                    value={rule.group_name}
                    onChange={(e) => updateRule(index, 'group_name', e.target.value)}
                    placeholder="e.g., Pita Selection, Meat Selection"
                    required
                  />
                </div>
                <div>
                  <Label>Component Category</Label>
                  <Select
                    value={rule.category_id?.toString() || "placeholder"}
                    onValueChange={(val) => updateRule(index, 'category_id', val === "placeholder" ? null : Number(val))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="placeholder" disabled>Select category</SelectItem>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id.toString()}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-4">
                <div>
                  <Label>Min Selection</Label>
                  <Input
                    type="number"
                    min="0"
                    value={rule.min_selection}
                    onChange={(e) => updateRule(index, 'min_selection', parseInt(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <Label>Max Selection</Label>
                  <Input
                    type="number"
                    min="1"
                    value={rule.max_selection}
                    onChange={(e) => updateRule(index, 'max_selection', parseInt(e.target.value) || 1)}
                  />
                </div>
                <div>
                  <Label>Included Quantity</Label>
                  <Input
                    type="number"
                    min="0"
                    value={rule.included_quantity}
                    onChange={(e) => updateRule(index, 'included_quantity', parseInt(e.target.value) || 0)}
                  />
                </div>
              </div>

              <div className="mb-4">
                <Label>Available Components</Label>
                <div className="grid grid-cols-3 gap-2 max-h-32 overflow-y-auto border rounded p-2">
                  {components.map((component) => (
                    <div key={component.id} className="flex items-center space-x-2">
                      <Checkbox
                        checked={rule.component_options.includes(component.id)}
                        onCheckedChange={(checked) => {
                          const newOptions = checked
                            ? [...rule.component_options, component.id]
                            : rule.component_options.filter(id => id !== component.id)
                          updateRule(index, 'component_options', newOptions)
                        }}
                      />
                      <span className="text-sm">{component.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Button type="button" onClick={() => removeRule(index)} variant="destructive" size="sm">
                <Trash2 className="h-4 w-4 mr-2" />
                Remove Rule
              </Button>
            </Card>
          ))}
        </div>
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="bg-purple-600 hover:bg-blue-700 text-white">
          Create Base Item
        </Button>
      </div>
    </form>
  )
} 