// packages/website-core/src/hooks/useMenu.ts
"use client";
import { MenuStore } from "@zorgo/universal/store";
import type { Category, MenuItem, Rule, RuleItem, RuleComponent } from "@zorgo/universal/interfaces";
import { useMemo } from "react";
import { getDefaultVariant } from "../utils/menuUtils";

export const GYRO_BAR_PRICE_CENTS = 1135
export const GYRO_BAR_CATEGORY_ID = 231
export const GYRO_BAR_BASE_ITEM_ID = 348
export const GYRO_BAR_ITEM_ID = 386

// a rule group ready for ClickableField
export interface CateringRuleGroup {
	ruleId: number
	groupName: string
	minSelection: number
	maxSelection: number
	includedQuantity: number
	required: boolean
	/** When set, this group is a child of the rule with this id — only shown when that rule has selections. */
	childOf?: number
	// each option maps to either a rule_item or rule_component
	options: {
		value: string   // "item::{item_id}" or "component::{component_id}"
		label: string
		sublabel?: string   // upcharge if any
		description?: string
		upcharge: number   // cents
	}[]
}

export function useMenu() {
	const items = MenuStore(state => state.items)
	const categories = MenuStore(state => state.categories)
	const rules = MenuStore(state => state.rules)


	const nonCateringItems: MenuItem[] = useMemo(() =>
		items.filter((item: MenuItem) => {
			const category = categories.find(c => c.category_id === item.category_id)
			return category?.is_catering === null
		}),
		[items, categories])

	const cateringPerPersonItems = useMemo(() =>
		items
			.filter((item: MenuItem) => {
				const category = categories.find(c => c.category_id === item.category_id)
				return category?.is_catering === true && item.per_person === true
			})
			.map(baseItem => {
				const variant = getDefaultVariant(baseItem)
				return { ...baseItem, price_cents: variant?.price ?? null }
			}),
		[items, categories])

	const cateringAddOns = useMemo(() =>
		cateringPerPersonItems.filter(
			item => item.base_item_id !== GYRO_BAR_BASE_ITEM_ID
		),
		[cateringPerPersonItems])

	// rules attached to the gyro bar — matched by base_item_id, item_id, or category_id
	const gyroBarRules: Rule[] = useMemo(() =>
		rules.filter(rule =>
			rule.base_item_id === GYRO_BAR_BASE_ITEM_ID ||
			rule.category_id === GYRO_BAR_CATEGORY_ID ||
			rule.item_id === GYRO_BAR_ITEM_ID
		),
		[rules])

	// shape rules into ClickableField-ready groups
	const cateringRuleGroups: CateringRuleGroup[] = useMemo(() => {
		const groups = gyroBarRules.flatMap(rule => {
			const options: CateringRuleGroup["options"] = [
				// rule_items — variant-level choices (sides, add-ons with upcharge)
				...(rule.items ?? []).map((ri: RuleItem) => {
					const menuItem = items.find(item =>
						item.variants?.some(v => v.item_id === ri.item_id)
					)
					const description = menuItem?.description?.trim() || undefined
					const variant = menuItem?.variants?.find(v => v.item_id === ri.item_id)
					const price = variant?.price || 0
					return {
						value: `item::${ri.item_id}`,
						label: ri.name,
						sublabel: price > 0
							? `+$${(price/100).toFixed(2)}`
							: undefined,
						description,
						upcharge: price,
					}
				}),
				// rule_components — component-level choices (proteins, sauces)
				...(rule.components ?? []).map((rc: RuleComponent) => ({
					value: `component::${rc.component_id}`,
					label: rc.name,
					sublabel: rc.upcharge_price > 0
						? `+$${(rc.upcharge_price / 100).toFixed(2)}`
						: undefined,
					upcharge: rc.upcharge_price,
				})),
			]

			if (options.length === 0) return []

			// Rule 447 (pita chip spread) belongs nested under Pita Chips (444) — replace with DB column when schema supports it
			const childOf = rule.rule_id === 447 ? 444 : undefined

			return [{
				ruleId: rule.rule_id!,
				groupName: rule.group_name,
				minSelection: rule.min_selection,
				maxSelection: rule.max_selection ?? Infinity,
				includedQuantity: rule.included_quantity,
				required: rule.min_selection > 0,
				childOf,
				options,
			}]
		})

		// top-level component-only groups first (protein, etc.), then item groups, children last
		return [...groups].sort((a, b) => {
			if (a.childOf !== undefined && b.childOf === undefined) return 1
			if (a.childOf === undefined && b.childOf !== undefined) return -1
			const aIsComponent = a.options.every(o => o.value.startsWith("component::"))
			const bIsComponent = b.options.every(o => o.value.startsWith("component::"))
			return (aIsComponent ? 0 : 1) - (bIsComponent ? 0 : 1)
		})
	}, [gyroBarRules, items])





	return {
		items: nonCateringItems,
		categories,
		cateringPerPersonItems,
		cateringAddOns,
		cateringRuleGroups,
	}
}