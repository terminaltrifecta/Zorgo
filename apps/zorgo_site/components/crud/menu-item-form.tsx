"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Trash2 } from "lucide-react"

interface MenuItemComponent {
  component_id: number
  component_name: string
  component_type: string
  servings_per_item: number
}

interface MenuItemVariant {
  name: string
  price: number
  is_active: boolean
  components: MenuItemComponent[]
}

interface BundledItem {
  included_item_id: number
  included_item_name: string
  quantity: number
}

interface RuleOption {
  component_id: number
  component_name: string
  upcharge_price: number
}

interface MenuItemRule {
  group_name: string
  min_selection: number
  max_selection: number
  included_quantity: number
  options: RuleOption[]
}

interface MenuItemFormData {
  name: string
  category_id: number
  category_name: string
  is_active: boolean
  description?: string
  variants: MenuItemVariant[]
  bundled_items: BundledItem[]
  rules: MenuItemRule[]
  franchise_id?: number
  location_id?: number
}

interface AvailableComponent {
  id: number
  name: string
  component_type: string
  serving_weight: number
}

interface CategoryOption { id: number; name: string }

interface MenuItemFormProps {
  mode: "create" | "edit"
  initialData?: MenuItemFormData
  availableComponents: AvailableComponent[]
  categories?: CategoryOption[]
  availableBaseItems?: { id: number; name: string }[]
  franchiseId?: number
  locationId?: number
  onSubmit: (data: MenuItemFormData) => void
  onCancel: () => void
}

export function MenuItemForm({ mode, initialData, availableComponents, categories = [], availableBaseItems = [], franchiseId, locationId, onSubmit, onCancel }: MenuItemFormProps) {
  const [formData, setFormData] = useState<MenuItemFormData>({
    name: "",
    category_id: categories[0]?.id ?? 0,
    category_name: categories[0]?.name ?? "",
    is_active: true,
    description: "",
    variants: [
      {
        name: "",
        price: 0,
        is_active: true,
        components: [],
      },
    ],
    bundled_items: [],
    rules: [],
    franchise_id: franchiseId,
    location_id: locationId,
  })

  useEffect(() => {
    if (initialData) {
      setFormData(initialData)
    }
  }, [initialData])

  const handleCategoryChange = (categoryId: string) => {
    const category = categories.find((c) => c.id === Number.parseInt(categoryId))
    if (category) {
      setFormData({
        ...formData,
        category_id: category.id,
        category_name: category.name,
      })
    }
  }

  const handleAddVariant = () => {
    setFormData((d) => ({
      ...d,
      variants: [
        ...d.variants,
        { name: "", price: 0, is_active: true, components: [] },
      ],
    }))
  }

  const handleRemoveVariant = (index: number) => {
    setFormData((d) => ({ ...d, variants: d.variants.filter((_, i) => i !== index) }))
  }

  const updateVariantField = (index: number, field: keyof MenuItemVariant, value: any) => {
    const list = [...formData.variants]
      ; (list[index] as any)[field] = value
    setFormData({ ...formData, variants: list })
  }

  const handleAddComponent = (variantIdx: number, componentId: string) => {
    const component = availableComponents.find((comp) => comp.id === Number.parseInt(componentId))
    if (!component) return

    setFormData((d) => {
      const variants = [...d.variants]
      const target = variants[variantIdx]
      if (target !== undefined && !target.components.some((c) => c.component_id === component.id)) {
        target.components.push({
          component_id: component.id,
          component_name: component.name,
          component_type: component.component_type,
          servings_per_item: 1,
        })
      }
      return { ...d, variants }
    })
  }

  const handleUpdateComponentServings = (variantIdx: number, compIdx: number, servings: number) => {
    setFormData((d) => {
      const variants = [...d.variants]
      if (variants[variantIdx] !== undefined && variants[variantIdx].components[compIdx] !== undefined) {
        variants[variantIdx].components[compIdx].servings_per_item = servings
      }
      return { ...d, variants }
    })
  }

  const handleRemoveComponent = (variantIdx: number, compIdx: number) => {
    setFormData((d) => {
      const variants = [...d.variants]
      if (variants[variantIdx] !== undefined) {
        variants[variantIdx].components = variants[variantIdx].components.filter((_, i) => i !== compIdx)
      }
      return { ...d, variants }
    })
  }

  const handleAddBundledItem = (itemId: string) => {
    const base = availableBaseItems.find((b) => b.id === Number(itemId))
    if (!base) return
    if (formData.bundled_items.some(b => b.included_item_id === base.id)) return
    setFormData(d => ({ ...d, bundled_items: [...d.bundled_items, { included_item_id: base.id, included_item_name: base.name, quantity: 1 }] }))
  }

  const handleUpdateBundleQty = (idx: number, qty: number) => {
    setFormData(d => {
      const list = [...d.bundled_items];
      if (list[idx] !== undefined) {
        list[idx].quantity = qty;
      }
      return { ...d, bundled_items: list };
    })
  }

  const handleRemoveBundledItem = (idx: number) => {
    setFormData(d => ({ ...d, bundled_items: d.bundled_items.filter((_, i) => i !== idx) }))
  }

  const addRule = () => {
    setFormData((d) => ({
      ...d,
      rules: [
        ...d.rules,
        { group_name: "", min_selection: 0, max_selection: 1, included_quantity: 0, options: [] },
      ],
    }))
  }

  const removeRule = (idx: number) => {
    setFormData(d => ({ ...d, rules: d.rules.filter((_, i) => i !== idx) }))
  }

  const updateRuleField = (idx: number, field: keyof MenuItemRule, value: any) => {
    setFormData(d => {
      const rules = [...d.rules];
      (rules[idx] as any)[field] = value; return { ...d, rules };
    })
  }

  const addRuleOption = (ruleIdx: number, componentId: string) => {
    const comp = availableComponents.find(c => c.id === Number(componentId)); if (!comp) return;
    setFormData(d => {
      const rules = [...d.rules];
      const r = rules[ruleIdx];
      if (r !== undefined && !r.options.some(o => o.component_id === comp.id)) r.options.push({ component_id: comp.id, component_name: comp.name, upcharge_price: 0 });
      return { ...d, rules };
    })
  }

  const updateOptionPrice = (ruleIdx: number, optIdx: number, price: number) => {
    setFormData(d => {
      const rules = [...d.rules]; if (rules[ruleIdx] !== undefined && rules[ruleIdx].options[optIdx] !== undefined) {
        rules[ruleIdx].options[optIdx].upcharge_price = price;
      }
      return { ...d, rules };
    })
  }

  const removeOption = (ruleIdx: number, optIdx: number) => {
    setFormData(d => {
      const rules = [...d.rules]; if (rules[ruleIdx] !== undefined) {
        if (rules[ruleIdx].options[optIdx] !== undefined) {
          rules[ruleIdx].options = rules[ruleIdx].options.filter((_, i) => i !== optIdx);
        }
      }
      return { ...d, rules };
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      ...formData,
      franchise_id: franchiseId,
      location_id: locationId,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="item-name">Menu Item Name</Label>
          <Input
            id="item-name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Margherita Pizza"
            required
          />
        </div>
        <div>
          <Label htmlFor="item-category">Category</Label>
          <Select value={formData.category_id.toString()} onValueChange={handleCategoryChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id.toString()}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="font-medium">Variants</h3>
          <Button type="button" size="sm" onClick={handleAddVariant}>
            + Add Variant
          </Button>
        </div>

        {formData.variants.map((variant, vIdx) => (
          <Card key={vIdx}>
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center space-x-4">
                <div className="flex flex-col flex-1">
                  <Label htmlFor={`variant-name-${vIdx}`}>Variant Name</Label>
                  <Input
                    id={`variant-name-${vIdx}`}
                    placeholder="e.g., Regular, Large"
                    value={variant.name}
                    onChange={(e) => updateVariantField(vIdx, 'name', e.target.value)}
                  />
                </div>
                <div className="flex flex-col w-32">
                  <Label htmlFor={`variant-price-${vIdx}`}>Price ($)</Label>
                  <Input
                    id={`variant-price-${vIdx}`}
                    type="number"
                    step="0.01"
                    placeholder="e.g., 9.99"
                    value={variant.price}
                    onChange={(e) => updateVariantField(vIdx, 'price', Number.parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="flex items-center space-x-2 pt-6">
                  <Checkbox id={`variant-active-${vIdx}`} checked={variant.is_active} onCheckedChange={(val) => updateVariantField(vIdx, 'is_active', !!val)} />
                  <Label htmlFor={`variant-active-${vIdx}`}>{variant.is_active ? 'Available' : 'Unavailable'}</Label>
                </div>
                {formData.variants.length > 1 && (
                  <Button type="button" variant="ghost" size="sm" className="mt-6" onClick={() => handleRemoveVariant(vIdx)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="space-y-3">
                {variant.components.map((comp, cIdx) => (
                  <Card key={cIdx}>
                    <CardContent className="p-3 flex items-center space-x-3">
                      <div className="flex-1">
                        <div className="font-medium text-sm">{comp.component_name}</div>
                        <Badge variant="outline" className="text-xs mt-1">{comp.component_type}</Badge>
                      </div>
                      <div className="flex flex-col w-24">
                        <Label htmlFor={`servings-${vIdx}-${cIdx}`}>Servings</Label>
                        <Input
                          id={`servings-${vIdx}-${cIdx}`}
                          type="number"
                          step="0.1"
                          placeholder="e.g., 1"
                          value={comp.servings_per_item}
                          onChange={(e) => handleUpdateComponentServings(vIdx, cIdx, Number.parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <span className="text-sm text-gray-600">servings</span>
                      <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveComponent(vIdx, cIdx)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}

                <Select onValueChange={(val) => handleAddComponent(vIdx, val)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Add component" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableComponents
                      .filter((comp) => !variant.components.some((v) => v.component_id === comp.id))
                      .map((comp) => (
                        <SelectItem key={comp.id} value={comp.id.toString()}>{comp.name} ({comp.component_type})</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="font-medium">Bundled Items (optional)</h3>
        </div>

        {formData.bundled_items.map((bi, idx) => (
          <Card key={idx}>
            <CardContent className="p-3 flex items-center space-x-3">
              <div className="flex-1 text-sm font-medium">{bi.included_item_name}</div>
              <div className="flex flex-col w-24">
                <Label htmlFor={`bundle-qty-${idx}`}>Quantity</Label>
                <Input
                  id={`bundle-qty-${idx}`}
                  type="number"
                  min="1"
                  placeholder="e.g., 2"
                  value={bi.quantity}
                  onChange={(e) => handleUpdateBundleQty(idx, Number(e.target.value) || 1)}
                />
              </div>
              <span className="text-sm">qty</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveBundledItem(idx)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        ))}

        <Select onValueChange={handleAddBundledItem}>
          <SelectTrigger>
            <SelectValue placeholder="Add bundled item" />
          </SelectTrigger>
          <SelectContent>
            {availableBaseItems
              .filter(b => !formData.bundled_items.some(bi => bi.included_item_id === b.id))
              .map(b => (<SelectItem key={b.id} value={b.id.toString()}>{b.name}</SelectItem>))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="font-medium">Rules (optional)</h3>
          <Button type="button" size="sm" onClick={addRule}>+ Add Rule</Button>
        </div>

        {formData.rules.map((rule, rIdx) => (
          <Card key={rIdx}>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center space-x-2">
                <div className="flex flex-col flex-1">
                  <Label htmlFor={`rule-name-${rIdx}`}>Group Name</Label>
                  <Input id={`rule-name-${rIdx}`} placeholder="e.g., Choose Your Protein" value={rule.group_name} onChange={(e) => updateRuleField(rIdx, 'group_name', e.target.value)} />
                </div>
                <div className="flex flex-col w-20">
                  <Label htmlFor={`rule-min-${rIdx}`}>Min</Label>
                  <Input id={`rule-min-${rIdx}`} type="number" placeholder="0" className="w-20" value={rule.min_selection} onChange={(e) => updateRuleField(rIdx, 'min_selection', Number(e.target.value))} />
                </div>
                <div className="flex flex-col w-20">
                  <Label htmlFor={`rule-max-${rIdx}`}>Max</Label>
                  <Input id={`rule-max-${rIdx}`} type="number" placeholder="1" className="w-20" value={rule.max_selection} onChange={(e) => updateRuleField(rIdx, 'max_selection', Number(e.target.value))} />
                </div>
                <div className="flex flex-col w-24">
                  <Label htmlFor={`rule-inc-${rIdx}`}>Included Qty</Label>
                  <Input id={`rule-inc-${rIdx}`} type="number" placeholder="0" className="w-24" value={rule.included_quantity} onChange={(e) => updateRuleField(rIdx, 'included_quantity', Number(e.target.value))} />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="self-center"
                  onClick={() => removeRule(rIdx)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              {rule.options.map((opt, oIdx) => (
                <div key={oIdx} className="flex items-center space-x-2 pl-4">
                  <span className="flex-1 text-sm">{opt.component_name}</span>
                  <div className="flex items-center space-x-2 w-40">
                    <Label htmlFor={`rule-option-price-${rIdx}-${oIdx}`} className="whitespace-nowrap text-sm">Upcharge ($)</Label>
                    <Input
                      id={`rule-option-price-${rIdx}-${oIdx}`}
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      className="w-24"
                      value={opt.upcharge_price}
                      onChange={(e) => updateOptionPrice(rIdx, oIdx, Number(e.target.value) || 0)}
                    />
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeOption(rIdx, oIdx)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}

              <Select onValueChange={(val) => addRuleOption(rIdx, val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Add option component" />
                </SelectTrigger>
                <SelectContent>
                  {availableComponents
                    .filter((c) => !rule.options.some((o) => o.component_id === c.id))
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id.toString()}>
                        {c.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex items-center space-x-2">
        <Checkbox id="item-active" checked={formData.is_active} onCheckedChange={(val) => setFormData({ ...formData, is_active: !!val })} />
        <Label htmlFor="item-active">{formData.is_active ? "Available" : "Unavailable"}</Label>
      </div>

      <div>
        <Label htmlFor="item-description">Description (Optional)</Label>
        <Textarea
          id="item-description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Brief description of the menu item"
          rows={2}
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-purple-600 hover:bg-purple-700 text-white"
          disabled={!formData.name || formData.variants.length === 0 || formData.variants.some(v => !v.name || v.price <= 0 || v.components.length === 0)}
        >
          {mode === "create" ? "Create Menu Item" : "Update Menu Item"}
        </Button>
      </div>
    </form>
  )
}
