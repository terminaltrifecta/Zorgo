"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { X, Plus, Save, Filter } from "lucide-react"

interface FilterRule {
  id: string
  field: string
  operator: string
  value: string
  logic?: "AND" | "OR"
}

interface SavedFilter {
  id: string
  name: string
  rules: FilterRule[]
}

interface AdvancedFiltersProps {
  onClose: () => void
  onApplyFilters: (filters: FilterRule[]) => void
  savedFilters: SavedFilter[]
  onSaveFilter: (filter: SavedFilter) => void
}

export function AdvancedFilters({ onClose, onApplyFilters, savedFilters, onSaveFilter }: AdvancedFiltersProps) {
  const [rules, setRules] = useState<FilterRule[]>([])
  const [filterName, setFilterName] = useState("")

  const fields = [
    { value: "ingredient", label: "Ingredient Name" },
    { value: "remaining", label: "Quantity Remaining" },
    { value: "costPerUnit", label: "Cost per Unit" },
    { value: "totalCost", label: "Total Cost" },
    { value: "supplier", label: "Supplier" },
    { value: "threshold", label: "Reorder Threshold" },
  ]

  const operators = [
    { value: "equals", label: "Equals" },
    { value: "contains", label: "Contains" },
    { value: "greater", label: "Greater than" },
    { value: "less", label: "Less than" },
    { value: "greaterEqual", label: "Greater than or equal" },
    { value: "lessEqual", label: "Less than or equal" },
  ]

  const addRule = () => {
    const newRule: FilterRule = {
      id: Date.now().toString(),
      field: "",
      operator: "",
      value: "",
      logic: rules.length > 0 ? "AND" : undefined,
    }
    setRules([...rules, newRule])
  }

  const updateRule = (id: string, updates: Partial<FilterRule>) => {
    setRules(rules.map((rule) => (rule.id === id ? { ...rule, ...updates } : rule)))
  }

  const removeRule = (id: string) => {
    setRules(rules.filter((rule) => rule.id !== id))
  }

  const applyFilters = () => {
    onApplyFilters(rules)
    onClose()
  }

  const saveFilter = () => {
    if (filterName && rules.length > 0) {
      const newFilter: SavedFilter = {
        id: Date.now().toString(),
        name: filterName,
        rules: [...rules],
      }
      onSaveFilter(newFilter)
      setFilterName("")
    }
  }

  const loadSavedFilter = (savedFilter: SavedFilter) => {
    setRules([...savedFilter.rules])
  }

  const clearAll = () => {
    setRules([])
  }

  return (
    <div className="space-y-6">
      {savedFilters.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Saved Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {savedFilters.map((filter) => (
                <Badge
                  key={filter.id}
                  variant="outline"
                  className="cursor-pointer hover:bg-gray-100"
                  onClick={() => loadSavedFilter(filter)}
                >
                  {filter.name}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Filter Rules</h3>
          <div className="flex space-x-2">
            <Button variant="outline" size="sm" onClick={addRule}>
              <Plus className="h-4 w-4 mr-1" /> Add Rule
            </Button>
            {rules.length > 0 && (
              <Button variant="outline" size="sm" onClick={clearAll}>
                Clear All
              </Button>
            )}
          </div>
        </div>

        {rules.length === 0 && (
          <div className="text-center py-8 text-gray-500">No filter rules defined. Click "Add Rule" to get started.</div>
        )}

        {rules.map((rule, index) => (
          <Card key={rule.id}>
            <CardContent className="pt-4">
              <div className="grid grid-cols-12 gap-2 items-center">
                {index > 0 && (
                  <div className="col-span-1">
                    <Select
                      value={rule.logic}
                      onValueChange={(value: "AND" | "OR") => updateRule(rule.id, { logic: value })}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AND">AND</SelectItem>
                        <SelectItem value="OR">OR</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className={index > 0 ? "col-span-3" : "col-span-4"}>
                  <Select value={rule.field} onValueChange={(value) => updateRule(rule.id, { field: value })}>
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Select field" />
                    </SelectTrigger>
                    <SelectContent>
                      {fields.map((field) => (
                        <SelectItem key={field.value} value={field.value}>
                          {field.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="col-span-3">
                  <Select value={rule.operator} onValueChange={(value) => updateRule(rule.id, { operator: value })}>
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Operator" />
                    </SelectTrigger>
                    <SelectContent>
                      {operators.map((operator) => (
                        <SelectItem key={operator.value} value={operator.value}>
                          {operator.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="col-span-4">
                  <Input
                    className="h-8"
                    value={rule.value}
                    onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                    placeholder="Value"
                  />
                </div>

                <div className="col-span-1">
                  <Button variant="ghost" size="sm" onClick={() => removeRule(rule.id)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {rules.length > 0 && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center space-x-2">
              <Input
                placeholder="Filter name"
                value={filterName}
                onChange={(e) => setFilterName(e.target.value)}
                className="flex-1"
              />
              <Button onClick={saveFilter} disabled={!filterName}>
                <Save className="h-4 w-4 mr-1" /> Save Filter
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end space-x-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={applyFilters} disabled={rules.length === 0}>
          <Filter className="h-4 w-4 mr-1" /> Apply Filters
        </Button>
      </div>
    </div>
  )
} 