import { getBoss, MessagingQueues as Queues } from "@zorgo/backend/messaging";
import axios from "axios";

const ML_API_BASE_URL = process.env.ML_API_BASE_URL ?? (() => { throw new Error("ML_API_BASE_URL is not set"); })();

async function runUserEmbeddingUpdate(): Promise<void> {
    console.log("[VECTOR] Starting user embedding update");
    await axios.post(`${ML_API_BASE_URL}/api/v1/embeddings/users/update`, null, {
        timeout: 300_000,
    });
    console.log("[VECTOR] User embedding update complete");
}

async function runFoodEmbeddingUpdate(): Promise<void> {
    console.log("[VECTOR] Starting food embedding update");
    await axios.post(`${ML_API_BASE_URL}/api/v1/embeddings/food/update`, null, {
        timeout: 300_000,
    });
    console.log("[VECTOR] Food embedding update complete");
}

export async function registerVectorEmbeddingWorker() {
    const boss = await getBoss();

    await boss.schedule(
        Queues.VECTOR_EMBEDDING_USER_UPDATE,
        "0 * * * *",
        {},
        { tz: "UTC" },
    );

    await boss.schedule(
        Queues.VECTOR_EMBEDDING_FOOD_UPDATE,
        "0 1 * * *",
        {},
        { tz: "UTC" },
    );

    await boss.work(Queues.VECTOR_EMBEDDING_USER_UPDATE, runUserEmbeddingUpdate);
    await boss.work(Queues.VECTOR_EMBEDDING_FOOD_UPDATE, runFoodEmbeddingUpdate);
}