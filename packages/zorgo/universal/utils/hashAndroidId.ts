import crypto from "crypto"


export function hashAndroidId(androidId: string) {
    const sharedSecret = "aidenisabitch982435ry78f4h78924rfh89"

    // hashing android id with shared secret
    console.log("android id", androidId)
    console.log("shared secret", sharedSecret)
    const hash = crypto.createHmac("sha256", sharedSecret)
        .update(androidId)
        .digest("hex");
    console.log("hash", hash)
    return hash;
}
