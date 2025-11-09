"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CheckCircle, Package, ChefHat, Menu, ArrowRight, Box } from "lucide-react"

interface CompletionProps {
  onContinue: () => void
  ingredientCount: number
  componentCount: number
  menuItemCount: number
  containerCount: number
  modificationCount: number
}

export function Completion({
  onContinue,
  ingredientCount,
  componentCount,
  menuItemCount,
  containerCount,
  modificationCount,
}: CompletionProps) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-8">
          <div className="mx-auto w-20 h-20 bg-purple-100 rounded-full flex items-center justify-center mb-6">
            <CheckCircle className="h-12 w-12 text-purple-600" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Setup Complete!</h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Congratulations! Your restaurant inventory system is now ready. Here's what you've set up:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="border-2 border-purple-200 bg-purple-50">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                <Package className="h-8 w-8 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Ingredients</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">{ingredientCount}</div>
                <p className="text-gray-600">ingredients selected and configured</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-purple-200 bg-purple-50">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                <ChefHat className="h-8 w-8 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Components</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">{componentCount}</div>
                <p className="text-gray-600">components created and ready for prep</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-purple-200 bg-purple-50">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                <Menu className="h-8 w-8 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Menu Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">{menuItemCount}</div>
                <p className="text-gray-600">menu items built and priced</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-purple-200 bg-purple-50">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                <Box className="h-8 w-8 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Containers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">{containerCount}</div>
                <p className="text-gray-600">containers created</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-purple-200 bg-purple-50">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                <Box className="h-8 w-8 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Modifications</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">{modificationCount}</div>
                <p className="text-gray-600">modifications created</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="bg-white rounded-lg p-6 mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">What's Next?</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-xs font-bold text-purple-600">1</span>
              </div>
              <div>
                <h4 className="font-medium text-gray-900">Start Managing Inventory</h4>
                <p className="text-sm text-gray-600">Track stock levels, receive deliveries, and manage waste</p>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-xs font-bold text-purple-600">2</span>
              </div>
              <div>
                <h4 className="font-medium text-gray-900">Set Up Suppliers</h4>
                <p className="text-sm text-gray-600">Add your suppliers and start creating orders</p>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-xs font-bold text-purple-600">3</span>
              </div>
              <div>
                <h4 className="font-medium text-gray-900">Prep Components</h4>
                <p className="text-sm text-gray-600">Start prepping your components and tracking servings</p>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-xs font-bold text-purple-600">4</span>
              </div>
              <div>
                <h4 className="font-medium text-gray-900">Monitor Performance</h4>
                <p className="text-sm text-gray-600">Use analytics to optimize costs and reduce waste</p>
              </div>
            </div>
          </div>
        </div>

        <div className="text-center">
          <Button size="lg" className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-4" onClick={onContinue}>
            Go to Dashboard
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
          <p className="text-sm text-gray-500 mt-4">
            You can always add more ingredients, components, and menu items later
          </p>
        </div>
      </div>
    </div>
  )
}
