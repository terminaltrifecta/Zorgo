/**
 * Zorgo-specific customer utilities used across multiple applications
 * These functions contain business logic specific to Zorgo's customer management
 */

import type { CustomerData } from "@zorgo/shared";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function getCustomer(
  supabase: SupabaseClient,
  firstName: string,
  lastName: string,
  phone: string,
  email?: string
): Promise<CustomerData> {
  let customerData: CustomerData | null = null;
  console.log("Get customer has been called", phone);

  console.log("Phone number", phone);
  console.log("Email", email);
  console.log("First name", firstName);
  console.log("Last name", lastName);

  const phoneNumber = parseInt(phone);

  // First, try to find customer by email if provided
  if (email) {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("email", email)
        .single();

      if (!error && data) {
        customerData = data;
      }
    } catch (err) {
      console.error("Error fetching customer data by email:", err);
    }
  }

  // If no customer found by email or email not provided, try phone number
  if (!customerData) {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("phone_number", phoneNumber)
        .single();

      if (!error && data) {
        customerData = data;
      }
    } catch (err) {
      console.error("Error fetching customer data by phone:", err);
    }
  }

  if (customerData) {
    return customerData;
  }

  console.log("Customer not found by email or phone, creating new customer");

  try {
    const { data: newCustomerData, error: newCustomerError } = await supabase
      .from("customers")
      .insert([
        {
          first_name: firstName,
          last_name: lastName,
          email: email || null,
          phone_number: phoneNumber,
        },
      ])
      .select("*")
      .single();

    if (newCustomerError || !newCustomerData) {
      console.error(
        "Error creating new customer:",
        newCustomerError ? newCustomerError.message : "Unknown error"
      );
      throw new Error("Failed to insert customer");
    }

    return newCustomerData;
  } catch (err) {
    console.error("Error during customer creation:", err);
    throw new Error("Failed to retrieve or create customer data");
  }
}
