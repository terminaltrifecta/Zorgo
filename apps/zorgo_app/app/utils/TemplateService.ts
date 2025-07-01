import { supabase } from "../supabase/supabase";
import type {
  ReceiptComponent,
  ReceiptTemplate,
  ReceiptLayout,
  TemplateType,
} from "../redux/slices/receiptSlice";

interface TemplateData {
  templates: ReceiptTemplate[];
  components: ReceiptComponent[];
  layouts: ReceiptLayout[];
}

class TemplateServiceClass {
  private cache: TemplateData | null = null;
  private lastFetched: number | null = null;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  /**
   * Fetches all template data (templates, components, layouts) from Supabase
   * Uses caching to avoid unnecessary API calls
   */
  async fetchAllTemplateData(forceRefresh = false): Promise<TemplateData> {
    // Return cached data if available and fresh
    if (!forceRefresh && this.cache && this.isCacheFresh()) {
      console.log("🎯 TemplateService: Returning cached template data");
      return this.cache;
    }

    console.log(
      "🔄 TemplateService: Fetching fresh template data from Supabase"
    );

    try {
      // Fetch all data in parallel for better performance
      const [templatesResult, componentsResult, layoutsResult] =
        await Promise.all([
          this.fetchTemplates(),
          this.fetchComponents(),
          this.fetchLayouts(),
        ]);

      const templateData: TemplateData = {
        templates: templatesResult,
        components: componentsResult,
        layouts: layoutsResult,
      };

      // Cache the results
      this.cache = templateData;
      this.lastFetched = Date.now();

      console.log(
        `✅ TemplateService: Successfully fetched ${templateData.templates.length} templates, ${templateData.components.length} components, ${templateData.layouts.length} layouts`
      );

      return templateData;
    } catch (error) {
      console.error("❌ TemplateService: Error fetching template data:", error);

      // Return cached data if available, even if stale
      if (this.cache) {
        console.log(
          "⚠️ TemplateService: Returning stale cached data due to error"
        );
        return this.cache;
      }

      // Return default/fallback data if no cache available
      return this.getFallbackTemplateData();
    }
  }

  /**
   * Forces a refresh of all template data
   */
  async refreshTemplateData(): Promise<TemplateData> {
    return this.fetchAllTemplateData(true);
  }

  /**
   * Fetches receipt templates from Supabase
   */
  private async fetchTemplates(): Promise<ReceiptTemplate[]> {
    try {
      // Try staging schema first, fallback to public
      let { data, error } = await supabase
        .schema("staging")
        .from("receipt_templates")
        .select("*")
        .order("template_name");

      if (error) {
        console.log(
          "🔄 TemplateService: Staging schema failed, trying public schema:",
          error
        );
        const result = await supabase
          .from("receipt_templates")
          .select("*")
          .order("template_name");
        data = result.data;
        error = result.error;
      }

      if (error) throw error;

      return (data || []).map((row: any) => ({
        template_id: String(row.template_id),
        franchise_id: String(row.franchise_id || "default_franchise"),
        purpose: row.purpose || "CUSTOMER_SALE",
        template_name: row.template_name || row.name || "Unnamed Template",
        created_at: row.created_at,
        updated_at: row.updated_at,
      }));
    } catch (error) {
      console.error("❌ TemplateService: Error fetching templates:", error);
      return this.getFallbackTemplates();
    }
  }

  /**
   * Fetches receipt components from Supabase
   */
  private async fetchComponents(): Promise<ReceiptComponent[]> {
    try {
      // Try staging schema first, fallback to public
      let { data, error } = await supabase
        .schema("staging")
        .from("receipt_components")
        .select("*")
        .order("component_type");

      if (error) {
        console.log(
          "🔄 TemplateService: Staging schema failed, trying public schema:",
          error
        );
        const result = await supabase
          .from("receipt_components")
          .select("*")
          .order("component_type");
        data = result.data;
        error = result.error;
      }

      if (error) throw error;

      return (data || []).map((row: any) => ({
        component_id: String(row.component_id),
        component_type: row.component_type || row.type,
        name: row.name || row.component_name || "Unnamed Component",
        default_properties:
          typeof row.default_properties === "string"
            ? JSON.parse(row.default_properties)
            : row.default_properties || {},
        created_at: row.created_at,
        updated_at: row.updated_at,
      }));
    } catch (error) {
      console.error("❌ TemplateService: Error fetching components:", error);
      return this.getFallbackComponents();
    }
  }

  /**
   * Fetches receipt layouts from Supabase
   */
  private async fetchLayouts(): Promise<ReceiptLayout[]> {
    try {
      // Try staging schema first, fallback to public
      let { data, error } = await supabase
        .schema("staging")
        .from("receipt_layout")
        .select("*")
        .order("display_order");

      if (error) {
        console.log(
          "🔄 TemplateService: Staging schema failed, trying public schema:",
          error
        );
        const result = await supabase
          .from("receipt_layout")
          .select("*")
          .order("display_order");
        data = result.data;
        error = result.error;
      }

      if (error) throw error;

      return (data || []).map((row: any) => ({
        layout_id: String(row.layout_id),
        template_id: String(row.template_id),
        component_id: String(row.component_id),
        display_order: row.display_order || 1,
        properties:
          typeof row.properties === "string"
            ? JSON.parse(row.properties)
            : row.properties || {},
        created_at: row.created_at,
        updated_at: row.updated_at,
      }));
    } catch (error) {
      console.error("❌ TemplateService: Error fetching layouts:", error);
      return [];
    }
  }

  /**
   * Gets template by ID and type with fallback logic
   */
  async getTemplateByTypeAndId(
    templateType: TemplateType,
    templateId?: string
  ): Promise<{
    template: ReceiptTemplate | null;
    layouts: ReceiptLayout[];
    components: ReceiptComponent[];
  }> {
    const data = await this.fetchAllTemplateData();

    // If specific template ID provided, use that
    if (templateId) {
      const template = data.templates.find((t) => t.template_id === templateId);
      if (template) {
        const layouts = data.layouts
          .filter((l) => l.template_id === templateId)
          .sort((a, b) => a.display_order - b.display_order);
        return { template, layouts, components: data.components };
      }
    }

    // Find first template of the requested type
    const template = data.templates.find((t) => t.purpose === templateType);
    if (template) {
      const layouts = data.layouts
        .filter((l) => l.template_id === template.template_id)
        .sort((a, b) => a.display_order - b.display_order);
      return { template, layouts, components: data.components };
    }

    // Fallback to any template
    const fallbackTemplate = data.templates[0] || null;
    if (fallbackTemplate) {
      const layouts = data.layouts
        .filter((l) => l.template_id === fallbackTemplate.template_id)
        .sort((a, b) => a.display_order - b.display_order);
      return {
        template: fallbackTemplate,
        layouts,
        components: data.components,
      };
    }

    return { template: null, layouts: [], components: data.components };
  }

  /**
   * Check if cached data is still fresh
   */
  private isCacheFresh(): boolean {
    if (!this.lastFetched) return false;
    return Date.now() - this.lastFetched < this.CACHE_DURATION;
  }

  /**
   * Provides fallback template data when Supabase is unavailable
   */
  private getFallbackTemplateData(): TemplateData {
    console.log("⚡ TemplateService: Using fallback template data");
    return {
      templates: this.getFallbackTemplates(),
      components: this.getFallbackComponents(),
      layouts: this.getFallbackLayouts(),
    };
  }

  /**
   * Fallback templates based on the provided database data
   */
  private getFallbackTemplates(): ReceiptTemplate[] {
    return [
      {
        template_id: "fallback_customer_template",
        franchise_id: "default_franchise",
        purpose: "CUSTOMER_SALE",
        template_name: "Default Customer Receipt",
      },
      {
        template_id: "fallback_kitchen_template",
        franchise_id: "default_franchise",
        purpose: "KITCHEN_ORDER",
        template_name: "Default Kitchen Order",
      },
    ];
  }

  /**
   * Fallback components based on the provided database data
   */
  private getFallbackComponents(): ReceiptComponent[] {
    return [
      {
        component_id: "1",
        component_type: "LOGO",
        name: "Business Logo",
        default_properties: {
          alt: "Business Logo",
          width: "150",
          height: "60",
          imageUrl: "/api/placeholder/150/60",
          alignment: "center",
        },
      },
      {
        component_id: "2",
        component_type: "BUSINESS_INFO",
        name: "Business Information",
        default_properties: {
          city: "Austin",
          phone: "(512) 555-0123",
          state: "TX",
          address: "123 Main Street",
          zipCode: "78701",
          fontSize: "14",
          alignment: "center",
          businessName: "Amigos Street Tacos",
        },
      },
      {
        component_id: "3",
        component_type: "DATE_TIME",
        name: "Date & Time",
        default_properties: {
          format: "MM/DD/YYYY hh:mm A",
          fontSize: "12",
          alignment: "center",
          showSeconds: false,
        },
      },
      {
        component_id: "4",
        component_type: "ORDER_NUMBER",
        name: "Order Number",
        default_properties: {
          prefix: "Order #",
          fontSize: "14",
          alignment: "center",
          fontWeight: "bold",
          orderNumber: "12345",
        },
      },
      {
        component_id: "5",
        component_type: "CUSTOMER_INFO",
        name: "Customer Information",
        default_properties: {
          fontSize: "14",
          showName: true,
          alignment: "left",
          showEmail: false,
          showPhone: false,
          customerName: "John Doe",
        },
      },
      {
        component_id: "6",
        component_type: "ITEM_LIST",
        name: "Order Items",
        default_properties: {
          fontSize: "14",
          alignment: "left",
          showPrices: true,
          showModifiers: true,
          showQuantities: true,
        },
      },
      {
        component_id: "7",
        component_type: "TOTALS_TABLE",
        name: "Order Totals",
        default_properties: {
          tax: 4.58,
          total: 60.08,
          showTax: true,
          taxRate: 8.25,
          fontSize: "14",
          subtotal: 55.5,
          alignment: "right",
          showTotal: true,
          showSubtotal: true,
        },
      },
      {
        component_id: "8",
        component_type: "QR_CODE",
        name: "QR Code",
        default_properties: {
          size: "100",
          text: "Scan for digital receipt",
          value: "https://example.com/receipt/12345",
          showText: true,
          alignment: "center",
        },
      },
      {
        component_id: "9",
        component_type: "TEXT",
        name: "Custom Text",
        default_properties: {
          text: "Thank you for your business!",
          color: "#000000",
          fontSize: "14",
          alignment: "center",
          fontWeight: "normal",
        },
      },
      {
        component_id: "10",
        component_type: "DIVIDER",
        name: "Divider Line",
        default_properties: {
          color: "#cccccc",
          style: "solid",
          width: "100%",
          margin: "8 0",
          thickness: "1",
        },
      },
      {
        component_id: "11",
        component_type: "PAYMENT_METHOD",
        name: "Payment Information",
        default_properties: {
          last4: "1234",
          method: "Credit Card",
          cardType: "Visa",
          fontSize: "12",
          alignment: "left",
          showLast4: true,
        },
      },
      {
        component_id: "12",
        component_type: "PROMOTIONAL_MESSAGE",
        name: "Promotional Message",
        default_properties: {
          message: "Visit us again for 10% off your next order!",
          padding: "8",
          fontSize: "12",
          alignment: "center",
          fontWeight: "normal",
          backgroundColor: "#f0f9ff",
        },
      },
    ];
  }

  /**
   * Fallback layouts for the default template
   */
  private getFallbackLayouts(): ReceiptLayout[] {
    return [
      {
        layout_id: "fallback_layout_1",
        template_id: "fallback_customer_template",
        component_id: "2", // BUSINESS_INFO
        display_order: 1,
        properties: {},
      },
      {
        layout_id: "fallback_layout_2",
        template_id: "fallback_customer_template",
        component_id: "4", // ORDER_NUMBER
        display_order: 2,
        properties: {},
      },
      {
        layout_id: "fallback_layout_3",
        template_id: "fallback_customer_template",
        component_id: "5", // CUSTOMER_INFO
        display_order: 3,
        properties: {},
      },
      {
        layout_id: "fallback_layout_4",
        template_id: "fallback_customer_template",
        component_id: "3", // DATE_TIME
        display_order: 4,
        properties: {},
      },
      {
        layout_id: "fallback_layout_5",
        template_id: "fallback_customer_template",
        component_id: "10", // DIVIDER
        display_order: 5,
        properties: {},
      },
      {
        layout_id: "fallback_layout_6",
        template_id: "fallback_customer_template",
        component_id: "6", // ITEM_LIST
        display_order: 6,
        properties: {},
      },
      {
        layout_id: "fallback_layout_7",
        template_id: "fallback_customer_template",
        component_id: "10", // DIVIDER
        display_order: 7,
        properties: {},
      },
      {
        layout_id: "fallback_layout_8",
        template_id: "fallback_customer_template",
        component_id: "7", // TOTALS_TABLE
        display_order: 8,
        properties: {},
      },
      {
        layout_id: "fallback_layout_9",
        template_id: "fallback_customer_template",
        component_id: "9", // TEXT
        display_order: 9,
        properties: { text: "Thank you for your order!" },
      },
      {
        layout_id: "fallback_layout_10",
        template_id: "fallback_customer_template",
        component_id: "9", // TEXT
        display_order: 10,
        properties: { text: "Ordering Powered by Zorgo!", fontWeight: "bold" },
      },
    ];
  }

  /**
   * Clear the cache (useful for testing or forcing refresh)
   */
  clearCache(): void {
    this.cache = null;
    this.lastFetched = null;
    console.log("🗑️ TemplateService: Cache cleared");
  }
}

// Export singleton instance
export const TemplateService = new TemplateServiceClass();
