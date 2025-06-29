"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Building2, Plus, CheckCircle } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useSupplierManagement } from "@/hooks/use-inventory"

interface Supplier {
  id: string
  name: string
  email: string
  phone: string
  address: string
}

export default function SupplierOnboardingPage() {
  const router = useRouter()
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [showForm, setShowForm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    address: ""
  })

  // Get the real supplier management hooks
  const {
    createSupplier,
    loading: supplierLoading,
    error: supplierError,
  } = useSupplierManagement(1) // Using location ID 1

  const handleAddSupplier = () => {
    const newSupplier: Supplier = {
      id: Date.now().toString(),
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      address: formData.address
    }
    setSuppliers([...suppliers, newSupplier])
    setFormData({ name: "", email: "", phone: "", address: "" })
    setShowForm(false)
  }

  const handleComplete = async () => {
    if (suppliers.length === 0) {
      alert("Please add at least one supplier before completing setup.")
      return
    }

    setIsLoading(true)
    try {
      console.log("Saving suppliers to database:", suppliers)

      // Save each supplier to the database
      for (const supplier of suppliers) {
        await createSupplier({
          location_id: 1, // Using location ID 1 for now
          name: supplier.name,
          email: supplier.email || undefined,
          phone_number: supplier.phone || undefined,
          address: supplier.address || undefined,
        })
      }

      console.log("All suppliers saved successfully")

      // Redirect to supplier management (no localStorage needed)
      router.push("/supplier-manage")
    } catch (error) {
      console.error("Error saving suppliers:", error)
      alert("Error saving suppliers. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <div className="mx-auto w-20 h-20 bg-purple-100 rounded-full flex items-center justify-center mb-6">
            <Building2 className="h-12 w-12 text-purple-600" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Set Up Your Suppliers</h1>
          <p className="text-xl text-gray-600">Add the suppliers you work with to manage orders and inventory</p>
        </div>

        {supplierError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800">Error: {supplierError}</p>
          </div>
        )}

        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Your Suppliers ({suppliers.length})</span>
              <Button 
                onClick={() => setShowForm(true)} 
                className="bg-purple-600 hover:bg-purple-700"
                disabled={isLoading}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Supplier
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {suppliers.length === 0 ? (
              <div className="text-center py-8">
                <Building2 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No suppliers added yet. Add your first supplier to get started.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {suppliers.map((supplier) => (
                  <div key={supplier.id} className="p-4 border rounded-lg">
                    <h3 className="font-semibold">{supplier.name}</h3>
                    <p className="text-sm text-gray-600">{supplier.email} • {supplier.phone}</p>
                    <p className="text-sm text-gray-500">{supplier.address}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {showForm && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Add New Supplier</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="name">Supplier Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter supplier name"
                  required
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Enter email address"
                />
              </div>
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Enter phone number"
                />
              </div>
              <div>
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Enter supplier address"
                  rows={3}
                />
              </div>
              <div className="flex space-x-2">
                <Button 
                  onClick={handleAddSupplier} 
                  disabled={!formData.name || isLoading}
                >
                  Add Supplier
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setShowForm(false)}
                  disabled={isLoading}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex justify-center">
          <Button 
            onClick={handleComplete} 
            size="lg"
            className="bg-green-600 hover:bg-green-700 text-white"
            disabled={suppliers.length === 0 || isLoading || supplierLoading}
          >
            {isLoading || supplierLoading ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                Saving Suppliers...
              </>
            ) : (
              <>
                <CheckCircle className="h-5 w-5 mr-2" />
                Complete Supplier Setup
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
} 