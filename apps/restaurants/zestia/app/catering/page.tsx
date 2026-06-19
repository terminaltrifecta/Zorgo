"use client";
import { Fragment, useMemo } from "react"
import Title from "@/components/layout/Title"
import Mission from "@/components/Mission"
import { useRouter } from "next/navigation"
import { useLocation, useMenu, useCateringConfig } from "@zorgo-website-core";
import type { Rule, RuleSelection, Selection, MenuItem } from "@zorgo/universal/interfaces";

import { getNearestPreferredTime, getLocationHoursForDate } from "@zorgo/universal/utils/locationUtils";
import { formatInTimeZone, toDate } from "date-fns-tz";
import { LOCATION_ORDERING_TIMEZONE } from "@zorgo/universal/utils/locationOrderingAvailability";

import { useCart } from "@zorgo-website-core";

import {
    DynamicFormShell,
    NameFields,
    PhoneField,
    Header,
    TextField,
    SectionLabel,
    DateTime,
    ConditionalRenderer,
    LocationField,
    GuestCountField,
    ClickableField,
    SubmitButton,
    EmailField,
    PricePreview,
    CheckboxField,
    DiscreteNumberField,
} from "@zorgo-website-core/src/components/Form";



/**
 * Distributes `total` portions across `count` selections as evenly as possible.
 * Remainder goes to the first slots in array order.
 * e.g. distributePortions(7, 4) → [2, 2, 2, 1]
 *
 * TODO: replace with frontend quantity selectors once the rule system supports it.
 */
function distributePortions(total: number, count: number): number[] {
    const base = Math.floor(total / count)
    const remainder = total % count
    return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0))
}

function getCateringButtonLabel(values: Record<string, unknown>): string {
    if (!values.lastName) return "Hungry yet?"
    if (!values.tosConsent) return "Almost there..."
    return "Next"
}

// todo: get food truck to use dis
function DetailCard(
    {
        header,
        items
    }: {
        header: string
        items: { itemHeader: string, itemDescription: string }[]
    }) {
    return (
        <div className="w-full space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">
                {header}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {items.map((i, index) => (
                    <div key={index} className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                        <p className="font-bold text-stone-800">{i.itemHeader}</p>
                        <p className="text-sm text-stone-500 leading-relaxed">
                            {i.itemDescription}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    )
}

const CATERING_PREFERRED_TIME = "13:15:00"

function getDefaultCateringDateTime(minimumNoticeHours: number) {
    const now = new Date()
    const todayStr = formatInTimeZone(now, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd")
    const preferredTimeDate = toDate(`${todayStr}T${CATERING_PREFERRED_TIME}`, { timeZone: LOCATION_ORDERING_TIMEZONE })
    const nearest = getNearestPreferredTime(minimumNoticeHours, preferredTimeDate, now)
    return {
        date: formatInTimeZone(nearest, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd"),
        time: formatInTimeZone(nearest, LOCATION_ORDERING_TIMEZONE, "HH:mm"),
    }
}

function buildRuleOptions(
    rule: Rule,
    allMenuItems: Array<{ variants: Array<{ item_id: number; price: number }>; description?: string | null }> = [],
) {
    return [
        ...(rule.items ?? []).map(ri => {
            const menuItem = allMenuItems.find(mi => mi.variants.some(v => v.item_id === ri.item_id))
            const variant = menuItem?.variants.find(v => v.item_id === ri.item_id)
            const price = variant?.price ?? ri.upcharge_price ?? 0
            return {
                label: ri.name,
                value: `item::${ri.item_id}`,
                sublabel: price > 0 ? `$${(price / 100).toFixed(2)}/person` : undefined,
                description: ri.description ?? menuItem?.description ?? undefined,
                upcharge: price,
                disabled: false as const,
            }
        }),
        ...(rule.components ?? []).map(rc => ({
            label: rc.name,
            value: `component::${rc.component_id}`,
            sublabel: rc.upcharge_price > 0 ? `+$${(rc.upcharge_price / 100).toFixed(2)}` : undefined,
            description: rc.description ?? undefined,
            upcharge: rc.upcharge_price,
            disabled: false as const,
        })),
    ]
}

function sortCateringRules(rules: Rule[]) {
    return rules
        .filter(r => (r.items?.length ?? 0) + (r.components?.length ?? 0) > 0)
        .sort((a, b) => {
            const aIsComp = !a.items?.length && !!a.components?.length
            const bIsComp = !b.items?.length && !!b.components?.length
            return (aIsComp ? 0 : 1) - (bIsComp ? 0 : 1)
        })
}

type SubRuleGroup = { subRule: Rule; parentRuleId: number; triggerItemIds: number[] }

function buildSubRuleGroups(primaryRules: Rule[], allMenuItems: MenuItem[]): SubRuleGroup[] {
    const seen = new Set<number>()
    const result: SubRuleGroup[] = []

    for (const rule of primaryRules) {
        const baseItemToItemIds = new Map<number, number[]>()
        for (const ri of rule.items ?? []) {
            const menuItem = allMenuItems.find(mi => mi.variants.some(v => v.item_id === ri.item_id))
            if (!menuItem) continue
            const bid = menuItem.base_item_id
            const group = baseItemToItemIds.get(bid) ?? []
            group.push(ri.item_id)
            baseItemToItemIds.set(bid, group)
        }
        for (const [, itemIds] of baseItemToItemIds) {
            const menuItem = allMenuItems.find(mi => mi.variants.some(v => itemIds.includes(v.item_id)))
            if (!menuItem?.rules?.length) continue
            for (const subRule of menuItem.rules) {
                if (subRule.rule_id == null || seen.has(subRule.rule_id)) continue
                seen.add(subRule.rule_id)
                result.push({ subRule, parentRuleId: rule.rule_id!, triggerItemIds: itemIds })
            }
        }
    }
    return result
}

function CateringForm() {
    const router = useRouter()

    const { cateringAddOns, cateringPrimaryItem, allItems: allMenuItems } = useMenu()
    const { locations, setSelectedLocation } = useLocation()
    const { addItem, setCustomer, setTimeRequested, setLocationId, setOrderType } = useCart()
    const { minimum_notice_hours, minimum_people_required } = useCateringConfig()

    const noticeHours = minimum_notice_hours ?? 48
    const minPeople = minimum_people_required ?? 10
    const { date: defaultDate, time: defaultTime } = getDefaultCateringDateTime(noticeHours)

    const sortedRules = sortCateringRules(cateringPrimaryItem?.rules ?? [])
    const subRuleGroups = useMemo(
        () => buildSubRuleGroups(cateringPrimaryItem?.rules ?? [], allMenuItems as MenuItem[]),
        [cateringPrimaryItem, allMenuItems],
    )

    async function handleSubmit(raw: Record<string, unknown>) {
        const values = raw as {
            firstName: string
            lastName: string
            phone: string
            email: string
            date: string
            time: string
            guestCount: number
            notes?: string
            pickupLocation: string
            [key: `rule_${number}`]: string[]
        }

        console.log("values:", values)

        function buildRuleSelections(rules: Rule[]): RuleSelection[] {
            return rules
                .filter(rule => (rule.items?.length ?? 0) + (rule.components?.length ?? 0) > 0)
                .flatMap(rule => {
                    const selected = (values[`rule_${rule.rule_id}`] ?? []) as string[]
                    if (!selected.length) return []

                    const quantities = rule.included_quantity > 1
                        ? distributePortions(rule.included_quantity, selected.length)
                        : selected.map(() => 1)

                    return [{
                        rule_id: rule.rule_id!,
                        group_name: rule.group_name,
                        selections: selected.map((optValue, i) => {
                            const [type, rawId] = optValue.split("::") as ["item" | "component", string]
                            const id = Number(rawId)
                            if (type === "item") {
                                const ri = rule.items?.find(item => item.item_id === id)
                                const variant = allMenuItems.flatMap(mi => mi.variants).find(v => v.item_id === id)
                                const upcharge = variant?.price ?? ri?.upcharge_price ?? 0
                                return { type, id, quantity: quantities[i]!, upcharge, name: ri?.name ?? "" } satisfies Selection
                            }
                            const rc = rule.components?.find(c => c.component_id === id)
                            const componentCount = selected.filter(s => s.startsWith("component::")).length
                            const serving_weight = rc?.serving_weight != null
                                ? rc.serving_weight / componentCount
                                : undefined
                            return { type, id, quantity: 1, upcharge: rc?.upcharge_price ?? 0, name: rc?.name ?? "", serving_weight } satisfies Selection
                        }),
                    }]
                })
        }

        const ruleSelections: RuleSelection[] = [
            ...buildRuleSelections(cateringPrimaryItem?.rules ?? []),
            ...buildRuleSelections(subRuleGroups.map(g => g.subRule)),
        ]

        setCustomer({
            first_name: values.firstName,
            last_name: values.lastName,
            phone: values.phone.replace(/\D/g, ""),
            email: values.email,
        })

        const timeRequested = new Date(`${values.date}T${values.time}:00`).toISOString()
        const guestCount = Number(values.guestCount)

        addItem({
            item_id: cateringPrimaryItem?.variants[0]?.item_id ?? 0,
            base_item_id: cateringPrimaryItem?.base_item_id ?? 0,
            name: cateringPrimaryItem?.name ?? "",
            quantity: guestCount,
            price: cateringPrimaryItem?.price_cents ?? 0,
            category_id: cateringPrimaryItem?.category_id ?? 0,
            is_catering: true,
            per_person: true,
            comments: values.notes ?? undefined,
            selections: ruleSelections,
        })

        setTimeRequested(timeRequested)
        const pickedLocationId = Number(values.pickupLocation)
        setLocationId(pickedLocationId)
        const pickedLocation = locations.find(l => l.location_id === pickedLocationId)
        if (pickedLocation) setSelectedLocation(pickedLocation)
        setOrderType(2)

        router.push("/payment");
    }

    return (
        <DynamicFormShell onSubmit={handleSubmit} className="w-full bg-white rounded-xl border border-stone-200 p-6 md:p-10 space-y-10">

            <SectionLabel
                className="form-section-label"
                label="What can we get for you?" />

            <div className="space-y-6">
                <ClickableField
                    fieldId="_gyroBarBase"
                    showLabel={false}
                    label="Gyro Bar"
                    minSelections={1}
                    maxSelections={1}
                    required={false}
                    disabled={true}
                    initialValue={["gyro_bar"]}
                    fieldLabelClassName="form-default-label"
                    optionActiveClassName="form-option-selected"
                    optionActiveLabelClassName="form-option-selected-label"
                    fieldErrorClassName="form-error"
                    inputClassName="form-option-check"
                    options={[{ label: "Gyro Bar", value: "gyro_bar", disabled: true }]}
                />
                <div className="pl-4 border-l-2 border-stone-200">
                    <ClickableField
                        fieldId="_gyroBarDefaultComponents"
                        label="Included"
                        minSelections={0}
                        maxSelections={3}
                        required={false}
                        disabled={true}
                        initialValue={["white_pita", "tomato", "sliced_onion"]}
                        fieldLabelClassName="form-default-label"
                        optionActiveClassName="form-option-selected"
                        optionActiveLabelClassName="form-option-selected-label"
                        fieldErrorClassName="form-error"
                        inputClassName="form-option-check"
                        options={[
                            { label: "White Pita", value: "white_pita", disabled: true },
                            { label: "Tomato", value: "tomato", disabled: true },
                            { label: "Sliced Onion", value: "sliced_onion", disabled: true },
                        ]}
                    />
                </div>
            </div>

            {sortedRules.map(rule => (
                <Fragment key={rule.rule_id}>
                    <ClickableField
                        fieldId={`rule_${rule.rule_id}`}
                        label={rule.group_name}
                        required={rule.min_selection > 0}
                        minSelections={rule.min_selection}
                        maxSelections={rule.max_selection ?? Infinity}
                        fieldLabelClassName="form-default-label"
                        optionActiveClassName="form-option-selected"
                        optionActiveLabelClassName="form-option-selected-label"
                        fieldErrorClassName="form-error"
                        inputClassName="form-option-check"
                        options={buildRuleOptions(rule, allMenuItems)}
                    />
                    {subRuleGroups
                        .filter(g => g.parentRuleId === rule.rule_id)
                        .map(({ subRule, triggerItemIds }) => (
                            <ConditionalRenderer
                                key={subRule.rule_id}
                                whenFormVal={v => {
                                    const raw = v[`rule_${rule.rule_id}`]
                                    const selected = Array.isArray(raw) ? raw : raw != null ? [raw as string] : []
                                    return selected.some(s => triggerItemIds.some(id => s === `item::${id}`))
                                }}
                            >
                                <ClickableField
                                    fieldId={`rule_${subRule.rule_id}`}
                                    label={subRule.group_name}
                                    required={subRule.min_selection > 0}
                                    minSelections={subRule.min_selection}
                                    maxSelections={subRule.max_selection ?? Infinity}
                                    fieldLabelClassName="form-default-label"
                                    optionActiveClassName="form-option-selected"
                                    optionActiveLabelClassName="form-option-selected-label"
                                    fieldErrorClassName="form-error"
                                    inputClassName="form-option-check"
                                    options={buildRuleOptions(subRule, allMenuItems)}
                                />
                            </ConditionalRenderer>
                        ))
                    }
                </Fragment>
            ))}

            <PricePreview
                items={[
                    {
                        id: (cateringPrimaryItem?.base_item_id ?? 0).toString(),
                        name: cateringPrimaryItem?.name ?? "",
                        priceCents: cateringPrimaryItem?.price_cents ?? 0,
                        isBase: true,
                        active_promo_id: cateringPrimaryItem?.active_promo_id,
                    },
                ]}
                ruleGroups={sortedRules.map(rule => ({
                    ruleId: rule.rule_id!,
                    options: buildRuleOptions(rule, allMenuItems),
                }))}
                className="mt-4 rounded-lg bg-white p-4 shadow-sm"
            />

            <ConditionalRenderer whenMediaQuery="(max-width: 768px)">
                <GuestCountField
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    sliderClassName="zestia-slider flex-[3]"
                    min={minPeople}
                    step={5}
                    max={200}
                />
            </ConditionalRenderer>

            <ConditionalRenderer whenMediaQuery="(min-width: 768px)">
                <DiscreteNumberField
                    fieldId="guestCount"
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                    min={minPeople}
                    step={5}
                    max={200}
                />
            </ConditionalRenderer>

            <SectionLabel
                label="Fulfillment"
                className="form-section-label" />

            <ClickableField
                fieldId="fulfillmentOption"
                label="How would you like to collect your meal?"
                minSelections={1}
                maxSelections={1}
                required={true}
                fieldLabelClassName="form-default-label"
                optionActiveClassName="form-option-selected"
                optionActiveLabelClassName="form-option-selected-label"
                fieldErrorClassName="form-error"
                inputClassName="form-option-check"
                options={[
                    { label: "Pickup", value: "pickup", disabled: true },
                ]}
                initialValue={["pickup"]}
            />

            <ConditionalRenderer whenFormVal={v => v.fulfillmentOption === "pickup"}>
                {locations.length > 0 && (
                    <ClickableField
                        key="pickupLocation"
                        fieldId="pickupLocation"
                        label="Pickup Location"
                        required={true}
                        minSelections={1}
                        maxSelections={1}
                        fieldLabelClassName="form-default-label"
                        optionActiveClassName="form-option-selected"
                        optionActiveLabelClassName="form-option-selected-label"
                        fieldErrorClassName="form-error"
                        inputClassName="form-option-check"
                        options={locations.map(opt => ({
                            label: opt.name,
                            value: opt.location_id.toString(),
                            disabled: false,
                        }))}
                    />
                )}

                <DateTime
                    dateLabel="Pickup Date"
                    timeLabel="Pickup Time"
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                    minimumNoticeHours={noticeHours}
                    minDate={new Date()}
                    dateInitialValue={defaultDate}
                    timeInitialValue={defaultTime}
                    timeBounds={(values) => {
                        const locationId = values["pickupLocation"] as string | undefined
                        const date = values["date"] as string | undefined
                        if (!locationId || !date) return {}
                        const loc = locations.find(l => l.location_id.toString() === locationId)
                        if (!loc) return {}
                        const { open, close } = getLocationHoursForDate(loc, date)
                        return { min: open ?? undefined, max: close ?? undefined }
                    }}
                />
            </ConditionalRenderer>

            {/* TODO: wire delivery path — add "Delivery" option to fulfillmentOption above,
                setOrderType(3), validate delivery_address, connect delivery fee from useCateringConfig */}
            <ConditionalRenderer whenFormVal={v => v.fulfillmentOption === "delivery"}>
                <DateTime
                    dateLabel="Delivery Date"
                    timeLabel="Delivery Time"
                    fieldClassName="form-input"
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                    minimumNoticeHours={noticeHours}
                    minDate={new Date()}
                    initialValue={{ date: defaultDate, time: defaultTime }}
                />
            </ConditionalRenderer>

            <ConditionalRenderer whenFormVal={v => v.fulfillmentOption === "delivery"}>
                <LocationField
                    fieldClassName="form-input"
                    showError={true}
                    showLabel={true}
                    fieldLabelClassName="form-default-label"
                    fieldErrorClassName="form-error"
                    disabled={false}
                />
            </ConditionalRenderer>

            <SectionLabel label="About you" className="form-section-label" />

            <NameFields
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                firstNamePlaceholder="First name"
                lastNamePlaceholder="Last name"
            />

            <PhoneField
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                disabled={false}
            />

            <EmailField
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                disabled={false}
                placeholder="info@gozestia.com"
            />

            <TextField
                fieldId="notes"
                label="Comments"
                placeholder="Any specific requests?"
                fieldClassName="form-input"
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                disabled={false}
                required={false}
            />

            <CheckboxField
                fieldId="tosConsent"
                label="I agree to the Terms of Service and Privacy Policy"
                required={true}
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                checkboxClassName="form-option-check"
            >
                {`By placing a catering order, I agree to the Terms of Service and Privacy Policy.`}
                <br />
                <a href="/terms#tos-consent" target="_blank" rel="noopener noreferrer" className="underline text-xs">View details</a>
            </CheckboxField>

            <CheckboxField
                fieldId="smsConsent"
                label={`I agree to receive marketing communications from Zestia`}
                required={false}
                fieldLabelClassName="form-default-label"
                fieldErrorClassName="form-error"
                checkboxClassName="form-option-check"
            >
                <em>{`(Optional) `}</em>
                {`Check this to receive promotions and special offers via email and text message.`}
                <br />
                <a
                    href="/terms#sms-consent"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-xs"
                >
                    View details
                </a>
            </CheckboxField>

            <div className="sticky w-full bottom-6 z-50 drop-shadow-xl">
                <SubmitButton
                    label="Proceed to Payment"
                    labelFn={getCateringButtonLabel}
                    loadingLabel="Submitting..."
                    className="
                    w-full bg-zestia-red-500 text-white rounded-xl px-4 py-3 text-base font-semibold
                    hover:enabled:bg-zestia-red-600
                    disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed
                    "
                />
            </div>

        </DynamicFormShell>
    )
}


export default function Catering() {
    return (
        <div className="bg-stone-50 min-h-screen">
            <Title title="Catering" image="/images/catering_header.jpg" />

            <div className="space-y-8 pt-4 w-[90vw] mx-auto max-w-[800px]">

                <div className="pt-8">
                    <Header
                        titleClassName={"text-5xl font-extrabold"}
                        subtitleClassName={"text-zestia-gray-500 text-lg font-bold"}
                        title="Order Catering with Zestia"
                        subtitle="Place a catering order in minutes directly from our site!"
                    />
                </div>

                <DetailCard
                    header="What comes with a Zestia catering order?"
                    items={[
                        {
                            itemHeader: "Gyro Bar",
                            itemDescription:
                                `The perfect way to feed a crowd. A self-serve
                                station with everything you need!`
                        },
                        {
                            itemHeader: "Add-ons",
                            itemDescription:
                                `Customize what comes with your gyro
                                bar to your heart's desire!`
                        },
                        {
                            itemHeader: "Utensils",
                            itemDescription:
                                `Forks, knives, napkins and more!`
                        },
                    ]}
                />
                <CateringForm />

            </div>

        </div>
    )
}
