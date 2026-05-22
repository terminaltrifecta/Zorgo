import { supabase } from "../../utils/supabase";
import { Platforms } from "../../interfaces";
import { PersonalMarketerRun, OutboundMessage } from "../../messagingSchemas";
import { MetricRequest, Promotion } from "../../interfaces";
import { filterBySchedule } from "../../utils/menuUtils";
import { MetricRequestParams, useMetric } from "../TelemetryStore";

export async function getPromotions(franchiseId: number): Promise<Promotion[]> {

    const { data, error } = await supabase
        .from("promotions")
        .select("*")
        .eq("franchise_id", franchiseId);

    if (error) {
        throw error;
    }
    return data as Promotion[];
}

export async function getActivePromotions(
    franchiseId: number,
    platform: Platforms = Platforms.Website,
    locationId?: number,
): Promise<{ all: Promotion[], active: Promotion[] }> {
    const { data: all, error } = await supabase
        .from("promotions")
        .select("*")
        .eq("is_active", true)
        .eq("franchise_id", franchiseId);

    if (error) throw error;

    const active = filterBySchedule(all, platform, locationId);
    return { all: all as Promotion[], active };

}

export async function getPromotionByCode(
    code: string,
    franchiseId: number
): Promise<Promotion | null> {


    const { data, error } = await supabase
        .from("promotions")
        .select("*")
        .eq("promo_code", code)
        .eq("franchise_id", franchiseId)
        .eq("is_active", true)
        .single();

    if (error || !data) return null;
    return data as Promotion;
}

export async function addPromotion(promotion: Promotion): Promise<Promotion> {
    const { data, error } = await supabase
        .from("promotions")
        .insert(promotion)
        .select("*")
        .single();

    if (error) throw error;
    return data as Promotion;
}

export async function updatePromotion(promotion: Promotion): Promise<Promotion> {
    const { data, error } = await supabase
        .from("promotions")
        .update(promotion)
        .eq("id", promotion.id)
        .select("*")
        .single();

    if (error) throw error;
    return data as Promotion;
}

export async function deletePromotion(promotionId: number): Promise<void> {
    const { data, error } = await supabase
        .from("promotions")
        .delete()
        .eq("id", promotionId)
        .select("*")
        .single();

    if (error) throw error;
    if (!data) console.log("No promotion deleted");

}

export async function fetchMarketerSettings(franchiseId: number): Promise<boolean> {

    const { data, error } = await supabase
        .from("franchise_marketing")
        .select("personal_marketer")
        .eq("franchise_id", franchiseId)
        .maybeSingle();

    if (error) throw error;
    return data?.personal_marketer ?? false;
}

export async function setPersonalMarketerEnabled(franchiseId: number, enabled: boolean): Promise<void> {
    const { error: toggleError } = await supabase
        .from("franchise_marketing")
        .upsert(
            { franchise_id: franchiseId, personal_marketer: enabled },
            { onConflict: "franchise_id" },
        );

    if (toggleError) throw toggleError;
    const { error: syncError } = await supabase
        .from("agent_skill_config")
        .upsert(
            {
                franchise_id: franchiseId,
                skill_id: "personal-marketer",
                enabled,
                updated_at: new Date().toISOString(),
            },
            { onConflict: "franchise_id,skill_id" },
        )

    if (syncError) throw syncError;
}

export async function getRecentRuns(
    franchiseId: number,
    limit: number = 10
): Promise<PersonalMarketerRun[]> {


    const { data, error } = await supabase
        .from("personal_marketer_runs")
        .select("*")
        .eq("franchise_id", franchiseId)
        .order("created_at", { ascending: false })
        .limit(limit);

    if (error) throw error;
    return data as PersonalMarketerRun[];
}

