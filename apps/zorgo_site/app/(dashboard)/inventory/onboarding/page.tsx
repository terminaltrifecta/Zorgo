"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, Package, CheckCircle, ArrowLeft, ArrowRight } from "lucide-react"
import { motion } from "framer-motion"
import { useInventoryManagementStore } from "@/stores/inventory-management-store"

interface InventoryItem {
  id: string
  name: string
  type: 'ingredient' | 'component'
  unit: string
  currentStock?: number
  lowThreshold?: number
  costPerUnit?: number
}

type OnboardingStep = "check" | "welcome" | "stock-levels" | "review" | "complete"

export default function InventoryOnboardingPage() {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<OnboardingStep>("check")
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const store = useInventoryManagementStore()

  // Mock data - in real app this would come from menu onboarding data
  const mockInventoryItems: InventoryItem[] = [
    { id: '1', name: 'Chicken Breast', type: 'ingredient', unit: 'kg' },
    { id: '2', name: 'Romaine Lettuce', type: 'ingredient', unit: 'kg' },
    { id: '3', name: 'Caesar Dressing', type: 'component', unit: 'servings' },
    { id: '4', name: 'Grilled Chicken', type: 'component', unit: 'servings' },
    { id: '5', name: 'Tomatoes', type: 'ingredient', unit: 'kg' },
    { id: '6', name: 'Burger Patties', type: 'ingredient', unit: 'pieces' },
  ]

  useEffect(() => {
    checkMenuOnboarding()
  }, [])

  const checkMenuOnboarding = async () => {
    setIsLoading(true)
    
    // Check if menu onboarding is completed
    const menuOnboardingCompleted = localStorage.getItem('zorgo_menu_onboarding_completed')
    
    if (!menuOnboardingCompleted) {
      // Show alert and redirect to menu onboarding
      alert("You need to complete menu onboarding first. You'll be redirected to set up your menu items, ingredients, and components.")
      router.push('/menu-onboarding')
      return
    }

    // If menu onboarding is completed, proceed with inventory setup
    setInventoryItems(mockInventoryItems.map(item => ({
      ...item,
      currentStock: 0,
      lowThreshold: item.type === 'ingredient' ? 1 : 5,
      costPerUnit: 0
    })))
    
    setCurrentStep("welcome")
    setIsLoading(false)
  }

  const handleStart = () => {
    setCurrentStep("stock-levels")
  }

  const updateInventoryItem = (id: string, field: keyof InventoryItem, value: number) => {
    setInventoryItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, [field]: value } : item
      )
    )
  }

  const handleStockLevelsNext = () => {
    setCurrentStep("review")
  }

  const handleReviewBack = () => {
    setCurrentStep("stock-levels")
  }

  const handleComplete = async () => {
    try {
      console.log("Saving initial inventory levels:", inventoryItems)

      // Persist each item's initial stock to the database
      const DEFAULT_LOCATION = 1 // TODO: replace with dynamic location selection once available
      for (const item of inventoryItems) {
        const quantityNumeric = Number(item.currentStock || 0)
        const lowThresholdNumeric = Number(item.lowThreshold || 0)

        if (item.type === "ingredient") {
          // Convert kilograms to grams for ingredients tracked in kg
          const quantityGrams = item.unit === "kg" ? quantityNumeric * 1000 : quantityNumeric
          await store.initializeIngredientStock(
            DEFAULT_LOCATION,
            parseInt(item.id, 10),
            quantityGrams,
            lowThresholdNumeric
          )
        } else {
          // Components are stored in servings directly
          await store.initializeComponentStock(
            DEFAULT_LOCATION,
            parseInt(item.id, 10),
            quantityNumeric,
            lowThresholdNumeric
          )
        }
      }

      // Set inventory onboarding completion flag
      localStorage.setItem("zorgo_inventory_onboarding_completed", "true")
      console.log("Inventory onboarding completed")

      setCurrentStep("complete")

      // Redirect after a short delay
      setTimeout(() => {
        router.push("/inventory")
      }, 2000)
    } catch (error) {
      console.error("Error completing inventory onboarding:", error)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Checking prerequisites...</p>
        </div>
      </div>
    )
  }

  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6 } }
  }

  const itemVariants = {
    hidden: { opacity: 0, x: -20 },
    visible: { opacity: 1, x: 0 }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100">
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="container mx-auto px-4 py-8 max-w-4xl"
      >
        {currentStep === "welcome" && (
          <Card className="text-center">
            <CardHeader>
              <motion.div variants={itemVariants} initial="hidden" animate="visible">
                <Package className="h-16 w-16 text-purple-600 mx-auto mb-4" />
                <CardTitle className="text-3xl font-bold text-gray-900 mb-2">
                  Set Up Your Inventory
                </CardTitle>
                <p className="text-gray-600 text-lg">
                  Now that your menu is set up, let's establish your initial inventory levels and stock thresholds.
                </p>
              </motion.div>
            </CardHeader>
            <CardContent>
              <motion.div 
                variants={itemVariants} 
                initial="hidden" 
                animate="visible"
                transition={{ delay: 0.2 }}
                className="space-y-4"
              >
                <Alert>
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>
                    Menu onboarding completed! We found {inventoryItems.length} items that need inventory setup.
                  </AlertDescription>
                </Alert>
                <Button 
                  onClick={handleStart}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-3 text-lg"
                >
                  Set Up Inventory Levels
                </Button>
              </motion.div>
            </CardContent>
          </Card>
        )}

        {currentStep === "stock-levels" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl font-bold text-gray-900 mb-2">
                Set Initial Stock Levels
              </CardTitle>
              <p className="text-gray-600">
                Enter your current inventory quantities and set low stock thresholds for alerts.
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {inventoryItems.map((item, index) => (
                  <motion.div
                    key={item.id}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    transition={{ delay: index * 0.1 }}
                    className="p-4 border rounded-lg bg-white"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <h3 className="font-semibold text-lg">{item.name}</h3>
                        <Badge variant={item.type === 'ingredient' ? 'outline' : 'secondary'}>
                          {item.type}
                        </Badge>
                      </div>
                      <span className="text-sm text-gray-500">Unit: {item.unit}</span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor={`stock-${item.id}`}>Current Stock</Label>
                        <Input
                          id={`stock-${item.id}`}
                          type="number"
                          min="0"
                          step="0.1"
                          value={item.currentStock || ''}
                          onChange={(e) => updateInventoryItem(item.id, 'currentStock', parseFloat(e.target.value) || 0)}
                          placeholder="0"
                          className="mt-1"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor={`threshold-${item.id}`}>Low Stock Threshold</Label>
                        <Input
                          id={`threshold-${item.id}`}
                          type="number"
                          min="0"
                          step="0.1"
                          value={item.lowThreshold || ''}
                          onChange={(e) => updateInventoryItem(item.id, 'lowThreshold', parseFloat(e.target.value) || 0)}
                          placeholder="0"
                          className="mt-1"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor={`cost-${item.id}`}>Cost per {item.unit} (Optional)</Label>
                        <Input
                          id={`cost-${item.id}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.costPerUnit || ''}
                          onChange={(e) => updateInventoryItem(item.id, 'costPerUnit', parseFloat(e.target.value) || 0)}
                          placeholder="0.00"
                          className="mt-1"
                        />
                      </div>
                    </div>
                  </motion.div>
                ))}
                
                <div className="flex justify-between pt-6">
                  <Button 
                    variant="outline" 
                    onClick={() => setCurrentStep("welcome")}
                    className="flex items-center space-x-2"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back</span>
                  </Button>
                  <Button 
                    onClick={handleStockLevelsNext}
                    className="bg-purple-600 hover:bg-purple-700 text-white flex items-center space-x-2"
                  >
                    <span>Review & Complete</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {currentStep === "review" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl font-bold text-gray-900 mb-2">
                Review Your Inventory Setup
              </CardTitle>
              <p className="text-gray-600">
                Please review your inventory levels before completing the setup.
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {inventoryItems.map((item) => (
                  <div key={item.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <span className="font-medium">{item.name}</span>
                      <Badge variant={item.type === 'ingredient' ? 'outline' : 'secondary'}>
                        {item.type}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-gray-600">
                        Stock: {item.currentStock} {item.unit} | Threshold: {item.lowThreshold} {item.unit}
                      </div>
                      {item.costPerUnit && item.costPerUnit > 0 && (
                        <div className="text-sm text-gray-500">
                          Cost: ${item.costPerUnit.toFixed(2)} per {item.unit}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                
                <div className="flex justify-between pt-6">
                  <Button 
                    variant="outline" 
                    onClick={handleReviewBack}
                    className="flex items-center space-x-2"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back to Edit</span>
                  </Button>
                  <Button 
                    onClick={handleComplete}
                    className="bg-purple-600 hover:bg-purple-700 text-white flex items-center space-x-2"
                  >
                    <CheckCircle className="h-4 w-4" />
                    <span>Complete Setup</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {currentStep === "complete" && (
          <Card className="text-center">
            <CardContent className="pt-8">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.5 }}
              >
                <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
              </motion.div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Inventory Setup Complete!
              </h2>
              <p className="text-gray-600 mb-6">
                Your inventory levels have been set up successfully. You'll be redirected to the inventory management dashboard.
              </p>
              <div className="animate-pulse text-purple-600">
                Redirecting to inventory management...
              </div>
            </CardContent>
          </Card>
        )}
      </motion.div>
    </div>
  )
} 