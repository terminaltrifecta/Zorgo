"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card } from "@/components/ui/card"
import { Plus, Trash2 } from "lucide-react"

interface MenuItem {
  id: number
  name: string
  averagePrice: number
}

interface BundledItem {
  item_id: number
  item_name: string
  quantity: number
}

interface CreateBundleFormProps {
  availableItems: MenuItem[]
  onSubmit: (data: {
    name: string
    price: number
    bundled_items: BundledItem[]
  }) => void
  onCancel: () => void
}

export function CreateBundleForm({
  availableItems,
  onSubmit,
  onCancel,
}: CreateBundleFormProps) {
  const [name, setName] = useState("")
  const [price, setPrice] = useState("")
  const [bundledItems, setBundledItems] = useState<BundledItem[]>([])

  const addBundledItem = () => {
    if (availableItems.length > 0) {
      const firstItem = availableItems[0]
      if (firstItem !== undefined) {
        const newBundledItem: BundledItem = {
          item_id: firstItem.id,
          item_name: firstItem.name,
          quantity: 1
        }
        setBundledItems([...bundledItems, newBundledItem])
      }
    }

    const updateBundledItem = (index: number, field: keyof BundledItem, value: any) => {
      const newItems = [...bundledItems]
      const currentItem = newItems[index]

      if (field === 'item_id') {
        const selectedItem = availableItems.find(item => item.id === value)
        if (selectedItem) {
          if (currentItem !== undefined) {
            newItems[index] = {
              ...currentItem,
              item_id: selectedItem.id,
              item_name: selectedItem.name
            }
          }
        }
      } else if (field === 'quantity') {
        if (currentItem !== undefined) {
          newItems[index] = {
            ...currentItem,
            quantity: typeof value === 'number' ? value : 1
          }
        }
      } else if (field === 'item_name') {
        if (currentItem !== undefined) {
          newItems[index] = {
            ...currentItem,
            item_name: value || ''
          }
        }
        setBundledItems(newItems)
      }

      const removeBundledItem = (index: number) => {
        setBundledItems(bundledItems.filter((_, i) => i !== index))
      }

      const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        onSubmit({
          name,
          price: parseFloat(price),
          bundled_items: bundledItems
        })
      }

      return (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bundle-name">Bundle Name</Label>
              <Input
                id="bundle-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Greek Combo, Family Pack"
                required
              />
            </div>

            <div>
              <Label htmlFor="bundle-price">Bundle Price ($)</Label>
              <Input
                id="bundle-price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="15.99"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <Label className="text-lg font-medium">Bundled Items</Label>
              <Button type="button" onClick={addBundledItem} variant="outline" size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Add Item
              </Button>
            </div>

            <div className="space-y-3">
              {bundledItems.map((bundledItem, index) => (
                <Card key={index} className="p-4">
                  <div className="flex items-center space-x-4">
                    <div className="flex-1">
                      <Label>Menu Item</Label>
                      <Select
                        value={bundledItem.item_id.toString()}
                        onValueChange={(val) => updateBundledItem(index, 'item_id', parseInt(val))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {availableItems.map((item) => (
                            <SelectItem key={item.id} value={item.id.toString()}>
                              {item.name} - ${item.averagePrice.toFixed(2)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="w-24">
                      <Label>Quantity</Label>
                      <Input
                        type="number"
                        min="1"
                        value={bundledItem.quantity}
                        onChange={(e) => updateBundledItem(index, 'quantity', parseInt(e.target.value) || 1)}
                      />
                    </div>

                    <Button
                      type="button"
                      onClick={() => removeBundledItem(index)}
                      variant="destructive"
                      size="sm"
                      className="mt-6"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              ))}

              {bundledItems.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No items added yet. Click "Add Item" to start building your bundle.
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" className="bg-green-600 hover:bg-green-700 text-white">
              Create Bundle
            </Button>
          </div>
        </form>
      )
    }
  }
}