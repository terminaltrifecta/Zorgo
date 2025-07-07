import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'

interface MenuStoreState {
  loading: boolean
  error: string | null
  componentIngredients?: any[]
  ingredients?: Record<number, any>
  zorgoIngredients?: Record<number, any>
  createIngredient: (payload: {
    franchise_id: number
    location_id: number
    zorgo_ingredient_id: number
    is_processed: boolean
    current_quantity: number
    low_threshold: number
    price_per_unit: number
    notes?: string | null
    constituents_data?: any | null
  }) => Promise<number | null>
  updateIngredient: (ingredient_id: number, ingredient_data: any) => Promise<void>
  deleteIngredient: (ingredient_id: number) => Promise<boolean>
}

export const useMenuStore = create<MenuStoreState>()(
  devtools((set) => ({
    loading: false,
    error: null,
    componentIngredients: [],
    ingredients: {},
    zorgoIngredients: {},

    async createIngredient(payload) {
      set({ loading: true })
      try {
        const { franchise_id, location_id, zorgo_ingredient_id, is_processed, current_quantity, low_threshold, price_per_unit, notes = null, constituents_data = null } = payload

        // Build the parameter object. All parameters expected by the SQL function must be
        // provided—even if `null`—so that PostgREST can match the signature.
        const rpcParams: Record<string, any> = {
          p_franchise_id: franchise_id,
          p_zorgo_ingredient_id: zorgo_ingredient_id,
          p_is_processed: is_processed,
          p_location_id: location_id,
          p_current_quantity: current_quantity,
          p_low_threshold: low_threshold,
          p_price_per_unit: price_per_unit,
          p_notes: notes,
          p_constituents_data: constituents_data,
        }

        const { data: newId, error } = await supabase
          .schema('staging')
          .rpc('create_ingredient', rpcParams)

        if (error) throw error

        set({ loading: false })
        return newId as number
      } catch (e) {
        set({ error: e instanceof Error ? e.message : 'Failed to create ingredient', loading: false })
        console.error(e)
        return null
      }
    },

    async updateIngredient(ingredient_id, ingredient_data) {
      set({ loading: true })
      try {
        // Clean data: ensure optional arrays/objects are not null
        const cleanData = {
          ...ingredient_data,
          constituents: ingredient_data.constituents ?? [],
        }

        const { error } = await supabase
          .schema('staging')
          .rpc('update_ingredient', {
            p_ingredient_id: ingredient_id,
            p_ingredient_data: cleanData,
          })

        if (error) throw error

        set({ loading: false })
      } catch (e) {
        const msg = (e as any)?.message ?? 'Failed to update ingredient'
        set({ error: msg, loading: false })
        console.error('updateIngredient error:', e)
      }
    },

    async deleteIngredient(ingredient_id) {
      set({ loading: true })
      try {
        const { data, error } = await supabase
          .schema('staging')
          .rpc('delete_ingredient', { p_ingredient_id: ingredient_id })

        if (error) throw error
        set({ loading: false })
        return true
      } catch (e) {
        const msg = (e as any)?.message ?? 'Failed to delete ingredient'
        set({ error: msg, loading: false })
        console.error('deleteIngredient error:', e)
        return false
      }
    },
  }))
) 