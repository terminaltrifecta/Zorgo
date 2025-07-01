"use client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Package, ChefHat, Menu, ArrowRight } from "lucide-react"

interface WelcomeProps {
  onStart: () => void
}

export function Welcome({ onStart }: WelcomeProps) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-purple-600 mb-4">Welcome to Zorgo</h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Let's get your restaurant set up with our inventory management system. We'll guide you through three simple
            steps to get started.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="border-2 border-purple-200">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                <Package className="h-8 w-8 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Step 1: Select Ingredients</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 text-center">
                Choose from our catalog of 1000+ ingredients. We'll help you find everything your restaurant needs.
              </p>
            </CardContent>
          </Card>

          <Card className="border-2 border-purple-200">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                <ChefHat className="h-8 w-8 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Step 2: Create Components</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 text-center">
                Build your prep components using the ingredients you selected. From sauces to portioned vegetables.
              </p>
            </CardContent>
          </Card>

          <Card className="border-2 border-purple-200">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                <Menu className="h-8 w-8 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Step 3: Build Menu Items</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 text-center">
                Create your menu items using the components you've prepared. Set prices and manage modifications.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="text-center">
          <Button size="lg" className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-4" onClick={onStart}>
            Get Started
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
          <p className="text-sm text-gray-500 mt-4">This should take about 10-15 minutes to complete</p>
        </div>
      </div>
    </div>
  )
}
