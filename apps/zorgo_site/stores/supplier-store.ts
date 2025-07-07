import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'

// --- Local helper --------------------------------------------------------
const toRecord = <T extends { [key: string]: any }>(
  array: T[],
  key: keyof T,
): Record<string | number, T> =>
  array.reduce((acc, item) => {
    acc[item[key] as any] = item
    return acc
  }, {} as Record<string | number, T>)

const parsePgArray = (input: any): string[] => {
  if (Array.isArray(input)) return input
  if (typeof input === 'string') {
    // remove braces if present and split by comma
    return input.replace(/^\{|\}$/g, '')
      .split(',')
      .map((s) => s.replace(/^"|"$/g, '').trim())
      .filter(Boolean)
  }
  return []
}

// --- Types ----------------------------------------------------------------
export interface Supplier {
  id: number
  location_id: number
  name: string
  email?: string | null
  phone_number?: string | null
  phone?: string | null // alias for UI
  address?: string | null
  categories?: string[]
  created_at?: string
  updated_at?: string
}

export interface SupplierOrder {
  id: number
  location_id: number
  supplier_id: number
  status_id: number
  order_date?: string // derived from created_at
  total_amount?: number
  created_at?: string
  updated_at?: string
}

export interface SupplierOrderItem {
  id: number
  order_id: number
  ingredient_id: number
  grams_per_package: number
  price_per_package: number
  quantity?: number
}

interface SupplierStoreState {
  suppliers: Record<number, Supplier>
  supplierOrders: Record<number, SupplierOrder>
  supplierOrderItems: SupplierOrderItem[]
  loading: boolean
  error: string | null

  // fetch
  fetchSuppliers: () => Promise<void>
  fetchSupplierOrders: (locationId: number) => Promise<void>
  fetchSupplierOrderItems: (orderId: number) => Promise<void>

  // CRUD
  createSupplier: (payload: Omit<Supplier, 'id'>) => Promise<Supplier | null>
  updateSupplier: (id: number, updates: Partial<Supplier>) => Promise<Supplier | null>
  deleteSupplier: (id: number) => Promise<void>

  createSupplierOrder: (locationId: number, supplierId: number, statusId: number) => Promise<SupplierOrder | null>
  updateSupplierOrder: (orderId: number, updates: Partial<SupplierOrder>) => Promise<void>
  deleteSupplierOrder: (orderId: number) => Promise<void>
  updateSupplierOrderStatus: (orderId: number, statusId: number) => Promise<void>

  addSupplierOrderItem: (
    orderId: number,
    ingredientId: number,
    gramsPerPackage: number,
    pricePerPackage: number,
    quantity?: number,
  ) => Promise<void>
  updateSupplierOrderItem: (orderItemId: number, updates: Partial<SupplierOrderItem>) => Promise<void>
  removeSupplierOrderItem: (orderItemId: number) => Promise<void>
}

export const useSupplierStore = create<SupplierStoreState>()(
  devtools((set, get) => ({
    suppliers: {},
    supplierOrders: {},
    supplierOrderItems: [],
    loading: false,
    error: null,

    //--------------------------------------------
    async fetchSuppliers() {
      set({ loading: true })
      try {
        const { data, error } = await supabase
          .schema('staging')
          .from('suppliers')
          .select('*')

        if (error) throw error

        const withAlias = (data || []).map((s) => ({
          ...s,
          phone: s.phone_number,
          address: s.location,
          categories: parsePgArray(s.categories),
        }))
        set((state) => ({ suppliers: { ...state.suppliers, ...toRecord(withAlias, 'id') }, loading: false }))
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to fetch suppliers', loading: false })
      }
    },

    async fetchSupplierOrders(locationId) {
      set({ loading: true })
      try {
        const { data, error } = await supabase
          .schema('staging')
          .from('supplier_orders')
          .select('*')
          .eq('location_id', locationId)

        if (error) throw error
        set((state) => ({
          supplierOrders: { ...state.supplierOrders, ...toRecord(data || [], 'id') },
          loading: false,
        }))
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to fetch supplier orders', loading: false })
      }
    },

    async fetchSupplierOrderItems(orderId) {
      set({ loading: true })
      try {
        const { data, error } = await supabase
          .schema('staging')
          .from('supplier_order_items')
          .select(`
            *,
            ingredient:ingredients(
              id,
              zorgo_ingredient_id,
              zorgo:zorgo_ingredients(name)
            )
          `)
          .eq('order_id', orderId)

        if (error) throw error
        set((state) => ({ supplierOrderItems: [...state.supplierOrderItems, ...(data || [])], loading: false }))
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to fetch order items', loading: false })
      }
    },

    //--------------------------------------------
    async createSupplier(payload) {
      set({ loading: true })
      try {
        const { address, categories = [], ...rest } = payload as any
        // Build JSON object expected by RPC (note categories string list)
        const rpcData = {
          name: rest.name,
          email: rest.email ?? null,
          phone_number: rest.phone_number ?? null,
          location: address ?? '',
          categories: categories.join(','), // RPC splits by comma
          location_id: rest.location_id,
        }

        const { data: newId, error } = await supabase
          .schema('staging')
          .rpc('create_supplier', {
            p_supplier_data: rpcData,
          })

        if (error) throw error

        // Fetch the newly created supplier row to get canonical data
        const { data: row, error: rowErr } = await supabase
          .schema('staging')
          .from('suppliers')
          .select('*')
          .eq('id', newId)
          .single()

        if (rowErr) throw rowErr

        const supplier = {
          ...row,
          phone: row.phone_number,
          address: row.location,
          categories: parsePgArray(row.categories),
        }

        set((state) => ({ suppliers: { ...state.suppliers, [supplier.id]: supplier }, loading: false }))
        return supplier
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to create supplier', loading: false })
        return null
      }
    },

    async updateSupplier(id, updates) {
      set({ loading: true })
      try {
        const { address, categories = [], ...rest } = updates as any

        const rpcData = {
          id,
          name: rest.name,
          email: rest.email ?? null,
          phone_number: rest.phone_number ?? null,
          location: address ?? '',
          categories: categories.join(','),
          location_id: rest.location_id,
        }

        const { data: returnedId, error } = await supabase
          .schema('staging')
          .rpc('update_supplier', { p_supplier_data: rpcData })

        if (error) throw error

        // Fetch updated row
        const { data, error: rowErr } = await supabase
          .schema('staging')
          .from('suppliers')
          .select('*')
          .eq('id', returnedId)
          .single()

        if (rowErr) throw rowErr

        const supplier = {
          ...data,
          phone: data.phone_number,
          address: data.location,
          categories: parsePgArray(data.categories),
        }

        set((state) => ({ suppliers: { ...state.suppliers, [id]: supplier }, loading: false }))
        return supplier
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to update supplier', loading: false })
        return null
      }
    },

    async deleteSupplier(id) {
      set({ loading: true })
      try {
        const { data: returnedId, error } = await supabase
          .schema('staging')
          .rpc('delete_supplier', { p_supplier_data: { id } })

        if (error) throw error

        set((state) => {
          const newSuppliers = { ...state.suppliers }
          delete newSuppliers[returnedId]
          return { suppliers: newSuppliers, loading: false }
        })
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to delete supplier', loading: false })
      }
    },

    //--------------------------------------------
    async createSupplierOrder(locationId, supplierId, statusId) {
      set({ loading: true })
      try {
        const { data, error } = await supabase
          .schema('staging')
          .from('supplier_orders')
          .insert({ location_id: locationId, supplier_id: supplierId, status_id: statusId })
          .select()
          .single()

        if (error) throw error
        set((state) => ({
          supplierOrders: { ...state.supplierOrders, [data.id]: data },
          loading: false,
        }))
        return data
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to create order', loading: false })
        return null
      }
    },

    async updateSupplierOrder(orderId, updates) {
      set({ loading: true })
      try {
        const { data, error } = await supabase
          .schema('staging')
          .from('supplier_orders')
          .update(updates)
          .eq('id', orderId)
          .select()
          .single()
        if (error) throw error
        set((state) => ({ supplierOrders: { ...state.supplierOrders, [orderId]: data }, loading: false }))
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to update order', loading: false })
      }
    },

    async deleteSupplierOrder(orderId) {
      set({ loading: true })
      try {
        const { error } = await supabase
          .schema('staging')
          .from('supplier_orders')
          .delete()
          .eq('id', orderId)
        if (error) throw error
        set((state) => {
          const newOrders = { ...state.supplierOrders }
          delete newOrders[orderId]
          return { supplierOrders: newOrders, loading: false }
        })
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to delete order', loading: false })
      }
    },

    async updateSupplierOrderStatus(orderId, statusId) {
      await get().updateSupplierOrder(orderId, { status_id: statusId })
    },

    //--------------------------------------------
    async addSupplierOrderItem(orderId, ingredientId, gramsPerPackage, pricePerPackage, quantity = 1) {
      set({ loading: true })
      try {
        await supabase
          .schema('staging')
          .from('supplier_order_items')
          .insert({ order_id: orderId, ingredient_id: ingredientId, grams_per_package: gramsPerPackage, price_per_package: pricePerPackage, quantity })
        set({ loading: false })
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to add order item', loading: false })
      }
    },

    async updateSupplierOrderItem(orderItemId, updates) {
      set({ loading: true })
      try {
        await supabase
          .schema('staging')
          .from('supplier_order_items')
          .update(updates)
          .eq('id', orderItemId)
        set({ loading: false })
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to update order item', loading: false })
      }
    },

    async removeSupplierOrderItem(orderItemId) {
      set({ loading: true })
      try {
        await supabase
          .schema('staging')
          .from('supplier_order_items')
          .delete()
          .eq('id', orderItemId)
        set({ loading: false })
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to remove order item', loading: false })
      }
    },
  }))
) 