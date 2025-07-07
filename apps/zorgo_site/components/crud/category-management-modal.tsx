"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Card } from "@/components/ui/card"
import { Plus, Edit2, Trash2, Save, X } from "lucide-react"
import { supabase } from "@/lib/supabase"

interface Category {
  category_id: number
  franchise_id: number
  name: string
}

interface CategoryManagementModalProps {
  isOpen: boolean
  onClose: () => void
  onCategoryChange: () => void
}

export function CategoryManagementModal({ isOpen, onClose, onCategoryChange }: CategoryManagementModalProps) {
  const [categories, setCategories] = useState<Category[]>([])
  const [newCategoryName, setNewCategoryName] = useState("")
  const [editingCategory, setEditingCategory] = useState<{ id: number; name: string } | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  // Fetch categories when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchCategories()
    }
  }, [isOpen])

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .schema('staging')
        .from('categories')
        .select('category_id, franchise_id, name')
        .eq('franchise_id', 3)
        .order('name')

      if (error) throw error
      setCategories(data || [])
    } catch (err) {
      console.error('Failed to fetch categories:', err)
    }
  }

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCategoryName.trim()) return

    setIsLoading(true)
    try {
      const { data, error } = await supabase
        .schema('staging')
        .from('categories')
        .insert({
          franchise_id: 3,
          name: newCategoryName.trim()
        })
        .select()
        .single()

      if (error) throw error

      setCategories([...categories, data])
      setNewCategoryName("")
      onCategoryChange()
    } catch (err) {
      console.error('Failed to create category:', err)
      alert('Failed to create category. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleEditCategory = async (categoryId: number, newName: string) => {
    if (!newName.trim()) return

    setIsLoading(true)
    try {
      console.log('Updating category:', categoryId, 'to:', newName.trim())
      
      const { data, error } = await supabase
        .schema('staging')
        .from('categories')
        .update({ name: newName.trim() })
        .eq('category_id', categoryId)
        .select()
        .single()

      if (error) {
        console.error('Database error updating category:', error)
        throw error
      }

      console.log('Category updated successfully:', data)
      setCategories(categories.map(cat => 
        cat.category_id === categoryId ? { ...cat, name: newName.trim() } : cat
      ))
      setEditingCategory(null)
      onCategoryChange()
    } catch (err) {
      console.error('Failed to update category:', err)
      alert(`Failed to update category: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteCategory = async (categoryId: number) => {
    setIsLoading(true)
    try {
      console.log('Deleting category:', categoryId)
      
      // Delete the category - related items will automatically be set to NULL due to foreign key constraint
      const { error } = await supabase
        .schema('staging')
        .from('categories')
        .delete()
        .eq('category_id', categoryId)

      if (error) {
        console.error('Database error deleting category:', error)
        throw error
      }

      console.log('Category deleted successfully')
      setCategories(categories.filter(cat => cat.category_id !== categoryId))
      onCategoryChange()
    } catch (err) {
      console.error('Failed to delete category:', err)
      alert(`Failed to delete category: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setIsLoading(false)
    }
  }

  const startEditing = (category: Category) => {
    setEditingCategory({ id: category.category_id, name: category.name })
  }

  const cancelEditing = () => {
    setEditingCategory(null)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Manage Categories</DialogTitle>
          <DialogDescription>
            Create new categories and manage existing ones for your menu items
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Create New Category */}
          <Card className="p-4">
            <h3 className="text-lg font-medium mb-4">Create New Category</h3>
            <form onSubmit={handleCreateCategory} className="flex gap-2">
              <div className="flex-1">
                <Label htmlFor="category-name">Category Name</Label>
                <Input
                  id="category-name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g., Appetizers, Main Dishes, Desserts"
                  required
                />
              </div>
              <div className="flex items-end">
                <Button 
                  type="submit" 
                  disabled={isLoading || !newCategoryName.trim()}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create
                </Button>
              </div>
            </form>
          </Card>

          {/* Existing Categories */}
          <Card className="p-4">
            <h3 className="text-lg font-medium mb-4">Existing Categories</h3>
            {categories.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No categories found</p>
            ) : (
              <div className="space-y-2">
                {categories.map((category) => (
                  <div key={category.category_id} className="flex items-center gap-2 p-3 border rounded-lg">
                    {editingCategory?.id === category.category_id ? (
                      <>
                        <Input
                          value={editingCategory.name}
                          onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                          className="flex-1"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleEditCategory(category.category_id, editingCategory.name)
                            }
                            if (e.key === 'Escape') {
                              cancelEditing()
                            }
                          }}
                        />
                        <Button
                          size="sm"
                          onClick={() => handleEditCategory(category.category_id, editingCategory.name)}
                          disabled={isLoading}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <Save className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={cancelEditing}
                          disabled={isLoading}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <span className="flex-1 font-medium">{category.name}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEditing(category)}
                          disabled={isLoading}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDeleteCategory(category.category_id)}
                          disabled={isLoading}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
} 