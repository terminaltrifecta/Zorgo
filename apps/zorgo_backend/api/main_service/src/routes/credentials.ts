import crypto from "crypto";
import express from "express";
const DEVICE_AUTH_SECRET = process.env.DEVICE_AUTH_SECRET; // long random string, never changes
import { supabase } from "../../lib/clients";
const router = express.Router();

function deriveDeviceCredentials(serialNumber: string) {
    const authSecret = process.env.DEVICE_AUTH_SECRET
    if (!authSecret) {
        throw new Error("[credentials.ts]: set the device auth secret por favor")
    }
    const hash = crypto
        .createHmac("sha256", authSecret)
        .update(serialNumber)
        .digest("hex");

    return {
        email: `device-${hash.slice(0, 16)}@zorgotech.internal`,
        password: hash,
    };
}

router.post("/", async (req, res) => {
    try {
        const { serialNumber } = req.body;
        console.log("[credentials] received serialNumber:", serialNumber);

        if (!serialNumber) {
            return res.status(400).json({ error: "No serial number provided" });
        }

        const { data: device, error: deviceFetchError } = await supabase
            .from("devices")
            .select("*")
            .eq("serial_number", serialNumber)
            .single();

        console.log("[credentials] device lookup result:", { device, deviceFetchError });

        if (deviceFetchError) return res.status(400).json({ error: deviceFetchError.message });
        if (!device) return res.status(403).json({ error: "Device not registered" });

        const { email, password } = deriveDeviceCredentials(serialNumber);
        console.log("[credentials] derived email:", email);

        const { data: existingUser } = await supabase.auth.admin
            .listUsers()
            .then(r => ({ data: r.data?.users?.find(u => u.email === email) }));

        console.log("[credentials] existingUser:", existingUser);

        if (!existingUser) {
            const { error } = await supabase.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: {
                    device_id: device.device_id,
                    serial_number: serialNumber,
                },
            });

            console.log("[credentials] createUser error:", error);
            if (error) return res.status(500).json({ error: error.message });
        }

        res.json({ email, password });

    } catch (err) {
        console.error("[credentials] unhandled error:", err);
        res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
});

export default router;