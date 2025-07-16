import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { addMinutes } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// Middleware
app.use(cors());
app.use(express.json());

// Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

// Initialize Resend only if API key exists
let resend: Resend | null = null;
if (process.env.RESEND_API_KEY) {
  resend = new Resend(process.env.RESEND_API_KEY);
}

// Types
interface Order {
  order_id: number;
  customer: {
    first_name: string;
    last_name: string;
    email: string;
  };
  location: {
    location_id: number;
    location_name: string;
  };
  franchise: {
    franchise_id: number;
    name: string;
    receipt_image_url?: string;
  };
  orderItems: Array<{
    item_id: number;
    name: string;
    price: number;
    quantity: number;
    comments?: string;
    modifications: Array<{
      modification_id: number;
      name: string;
      price: number;
    }>;
  }>;
  readyTime: string;
  total: number;
}

interface OrderedItemData {
  item_id: number;
  item_name: string;
  price: number;
  quantity: number;
  comments?: string;
  modifications: Array<{
    modification_id: number;
    name: string;
    price: number;
  }>;
}

// Utility functions - keeping identical to original Vercel version
async function getOrderDetails(orderId: number): Promise<Order> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
            order_id,
            order_status,
            time_requested,
            time_placed,
            customers (*),
            locations (
                *,
                franchises (*)
            ),
            order_items (
                quantity,
                comments,
                items (*),
                modified_ordered_items(
                    modifications(*)
                )
            )
        `
    )
    .eq("order_id", orderId)
    .single();

  if (error) {
    console.error("Error fetching order details:", error);
    throw new Error(`Failed to fetch order details for orderId: ${orderId}`);
  }

  // Calculate ready time by adding the requested number of minutes to time_placed
  const readyDate = addMinutes(new Date(data.time_placed), data.time_requested);

  const customerData = Array.isArray(data.customers)
    ? data.customers[0]
    : data.customers;
  const locationData = Array.isArray(data.locations)
    ? data.locations[0]
    : data.locations;
  const franchiseData = locationData?.franchise ?? null;

  // Compute total: (item price + modification price sum) * quantity, summed across items
  const calculatedTotal = data.order_items.reduce((acc: number, item: any) => {
    const baseCents = Math.round((item.items.price || 0) * 100) * item.quantity;
    const modsCentsPerUnit = item.modified_ordered_items.reduce(
      (mAcc: number, mod: any) => mAcc + (mod.modifications.price || 0),
      0
    );
    const modsCents = modsCentsPerUnit * item.quantity;
    return acc + baseCents + modsCents;
  }, 0);

  const mappedOrder: Order = {
    order_id: data.order_id,
    customer: customerData,
    location: locationData,
    franchise: franchiseData,
    orderItems: data.order_items.map((item: any) => ({
      item_id: item.items.item_id,
      name: item.items.name,
      price: item.items.price,
      quantity: item.quantity,
      comments: item.comments,
      modifications: item.modified_ordered_items.map(
        (mod: any) => mod.modifications
      ),
    })),
    readyTime: readyDate.toISOString(),
    total: calculatedTotal,
  };

  return mappedOrder;
}

async function sendConfirmationEmail({
  order,
}: {
  order: Order;
}): Promise<{ success: boolean; error?: string; data?: any }> {
  try {
    // Check if Resend is properly initialized
    if (!resend) {
      console.warn("Resend API key not configured - skipping email sending");
      return { success: false, error: "Email service not configured" };
    }

    console.log("Sending confirmation email with params:", {
      to: order.customer.email,
      customerName: `${order.customer.first_name} ${order.customer.last_name}`,
      locationID: order.location.location_id,
      readyTime: order.readyTime,
      paymentStatus: "",
      franchiseId: order.franchise.franchise_id,
    });

    const formattedTime = formatInTimeZone(
      order.readyTime,
      "America/New_York",
      "hh:mm a MM/dd/yyyy"
    );

    const restaurantImage = order.franchise.receipt_image_url || null;

    // adapt items to OrderedItemData-like shape expected by template
    const emailItems = order.orderItems.map((item: any) => ({
      item_id: item.item_id,
      item_name: item.name, // extra property used by template
      price: item.price,
      quantity: item.quantity,
      comments: item.comments,
      modifications: item.modifications,
    })) as any as OrderedItemData[];

    // Simple email template since we don't have access to the React template
    const emailHtml = `
      <html>
        <body>
          <h2>Order Confirmation - ${order.franchise.name}</h2>
          <p>Hello ${order.customer.first_name} ${order.customer.last_name},</p>
          <p>Your order has been confirmed at ${order.location.location_name}.</p>
          <p>Ready time: ${formattedTime}</p>
          <p>Total: $${(order.total / 100).toFixed(2)}</p>
          <h3>Order Items:</h3>
          <ul>
            ${emailItems.map(item => `
              <li>
                ${item.quantity}x ${item.item_name} - $${item.price.toFixed(2)}
                ${item.comments ? `<br>Comments: ${item.comments}` : ''}
                ${item.modifications.length > 0 ? `<br>Modifications: ${item.modifications.map(mod => mod.name).join(', ')}` : ''}
              </li>
            `).join('')}
          </ul>
          <p>Thank you for your order!</p>
        </body>
      </html>
    `;

    const data = await resend.emails.send({
      from: `${order.franchise.name} <confirmation@zorgotech.com>`,
      to: order.customer.email,
      subject: "Order Confirmation",
      html: emailHtml,
    });

    console.log("Email sent successfully:", data);
    return { success: true, data };
  } catch (error: any) {
    console.error("Error sending email:", error);
    // Don't throw the error - just log it and return failure status
    return { success: false, error: error.message };
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'send-receipt',
    timestamp: new Date().toISOString()
  });
});

// Send receipt endpoint - keeping identical logic to original
app.post('/', async (req: any, res: any) => {
  try {
    const { order_id } = req.body;

    if (!order_id) {
      return res.status(400).json({ error: "Missing required field: order_id" });
    }

    const order = await getOrderDetails(order_id as number);

    await sendConfirmationEmail({ order });

    res.status(200).json({ message: "Receipt email sent successfully!" });
  } catch (error: any) {
    console.error("Error sending receipt email:", error);
    res.status(500).json({ error: "Failed to send receipt email", details: error.message });
  }
});

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({
    error: "Route not found",
    service: "send-receipt",
    path: req.path,
    method: req.method
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Send Receipt Service running on port ${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
});