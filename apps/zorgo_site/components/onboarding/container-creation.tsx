"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ContainerIcon, Plus, ArrowRight, ArrowLeft, Edit, Trash2 } from "lucide-react"

interface Container {
  id: string
  name: string
  tare_weight_grams: number
}

interface ContainerCreationProps {
  onNext: (containers: Container[]) => void
  onBack: () => void
}

const commonContainers = [
  { name: "Large Prep Bowl", tare_weight_grams: 500 },
  { name: "Medium Container", tare_weight_grams: 300 },
  { name: "Small Container", tare_weight_grams: 150 },
  { name: "Sauce Cup", tare_weight_grams: 25 },
  { name: "Sheet Pan", tare_weight_grams: 800 },
  { name: "Mixing Bowl", tare_weight_grams: 400 },
  { name: "Storage Container", tare_weight_grams: 200 },
  { name: "Portion Cup", tare_weight_grams: 15 },
]

export function ContainerCreation({ onNext, onBack }: ContainerCreationProps) {
  const [containers, setContainers] = useState<Container[]>([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingContainer, setEditingContainer] = useState<Container | null>(null)

  const [formData, setFormData] = useState({
    name: "",
    tare_weight_grams: "",
  })

  const handleCreateContainer = () => {
    setFormData({
      name: "",
      tare_weight_grams: "",
    })
    setEditingContainer(null)
    setShowCreateModal(true)
  }

  const handleEditContainer = (container: Container) => {
    setFormData({
      name: container.name,
      tare_weight_grams: container.tare_weight_grams.toString(),
    })
    setEditingContainer(container)
    setShowCreateModal(true)
  }

  const handleDeleteContainer = (containerId: string) => {
    setContainers(containers.filter((container) => container.id !== containerId))
  }

  const handleAddCommonContainer = (commonContainer: { name: string; tare_weight_grams: number }) => {
    const newContainer: Container = {
      id: Date.now().toString(),
      name: commonContainer.name,
      tare_weight_grams: commonContainer.tare_weight_grams,
    }
    setContainers([...containers, newContainer])
  }

  const handleSaveContainer = () => {
    if (!formData.name || !formData.tare_weight_grams) return

    const newContainer: Container = {
      id: editingContainer?.id || Date.now().toString(),
      name: formData.name,
      tare_weight_grams: Number.parseFloat(formData.tare_weight_grams),
    }

    if (editingContainer) {
      setContainers(containers.map((container) => (container.id === editingContainer.id ? newContainer : container)))
    } else {
      setContainers([...containers, newContainer])
    }

    setShowCreateModal(false)
    setEditingContainer(null)
  }

  const handleNext = () => {
    onNext(containers)
  }

  const formatWeight = (grams: number) => {
    if (grams >= 1000) {
      return `${(grams / 1000).toFixed(1)}kg`
    }
    return `${grams}g`
  }

  const isCommonContainerAdded = (commonContainer: { name: string; tare_weight_grams: number }) => {
    return containers.some(
      (container) =>
        container.name === commonContainer.name && container.tare_weight_grams === commonContainer.tare_weight_grams,
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Set Up Your Containers</h1>
              <p className="text-gray-600 mt-2">
                Add common containers or create custom ones for portion control and prep batches.
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Step 2 of 5</div>
              <div className="text-lg font-semibold text-purple-600">{containers.length} containers</div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-purple-600 h-2 rounded-full w-2/5"></div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Common Containers */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Quick Add Common Containers</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {commonContainers.map((commonContainer, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      className="w-full justify-start h-auto p-3"
                      onClick={() => handleAddCommonContainer(commonContainer)}
                      disabled={isCommonContainerAdded(commonContainer)}
                    >
                      <div className="text-left">
                        <div className="font-medium">{commonContainer.name}</div>
                        <div className="text-sm text-gray-600">{formatWeight(commonContainer.tare_weight_grams)}</div>
                      </div>
                      {!isCommonContainerAdded(commonContainer) && <Plus className="h-4 w-4 ml-auto" />}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Created Containers */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Your Containers ({containers.length})</CardTitle>
                  <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={handleCreateContainer}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Custom
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {containers.map((container) => (
                    <div key={container.id} className="p-4 border rounded-lg">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <ContainerIcon className="h-5 w-5 text-purple-600" />
                            <h4 className="font-medium">{container.name}</h4>
                          </div>
                          <div className="text-sm text-gray-600">
                            Tare Weight: {formatWeight(container.tare_weight_grams)}
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEditContainer(container)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteContainer(container.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {containers.length === 0 && (
                    <div className="text-center text-gray-500 py-12">
                      <ContainerIcon className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                      <p className="text-lg font-medium">No containers added yet</p>
                      <p className="text-sm">Add common containers or create custom ones</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex justify-between mt-8">
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Ingredients
          </Button>
          <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={handleNext}>
            Next
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </div>

        {/* Create/Edit Container Modal */}
        <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingContainer ? "Edit Container" : "Create Custom Container"}</DialogTitle>
              <DialogDescription>
                Define your container details for accurate portion control and inventory tracking.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="container-name">Container Name</Label>
                <Input
                  id="container-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Large Prep Bowl, Sauce Cup"
                />
              </div>

              <div>
                <Label htmlFor="tare-weight">Tare Weight (grams)</Label>
                <Input
                  id="tare-weight"
                  type="number"
                  value={formData.tare_weight_grams}
                  onChange={(e) => setFormData({ ...formData, tare_weight_grams: e.target.value })}
                  placeholder="500"
                />
                <p className="text-sm text-gray-500 mt-1">
                  The weight of the empty container (used for net weight calculations)
                </p>
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </Button>
                <Button
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                  onClick={handleSaveContainer}
                  disabled={!formData.name || !formData.tare_weight_grams}
                >
                  {editingContainer ? "Update Container" : "Create Container"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
