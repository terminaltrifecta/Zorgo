import { spawn } from "child_process";
import { getBoss, MessagingQueues as Queues } from "@zorgo/backend/messaging";

enum VectorEmbeddingKind {
    USERS_128 = "users-128",
    USERS_32 = "users-32",
    FOOD_128 = "food-128",
    FOOD_32 = "food-32",
}

const ML_API_ROOT = process.env.ML_API_ROOT ?? (() => { throw new Error("ML_API_ROOT is not set"); })();


const SCRIPT_PATHS: Record<VectorEmbeddingKind, string> = {
    [VectorEmbeddingKind.USERS_32]: `${ML_API_ROOT}/app/recommendation/userspace_embedding_32_dimensions/auto_updating_user_embeddings_32.py`,
    [VectorEmbeddingKind.USERS_128]: `${ML_API_ROOT}/app/recommendation/userspace_embedding_128_dimensions/auto_updating_user_embeddings_128.py`,
    [VectorEmbeddingKind.FOOD_32]: `${ML_API_ROOT}/app/recommendation/userspace_embedding_32_dimensions/auto_updating_food_embeddings_32.py`,
    [VectorEmbeddingKind.FOOD_128]: `${ML_API_ROOT}/app/recommendation/userspace_embedding_128_dimensions/auto_updating_food_embeddings_128.py`,
};

const USER_KINDS = [VectorEmbeddingKind.USERS_32, VectorEmbeddingKind.USERS_128];
const FOOD_KINDS = [VectorEmbeddingKind.FOOD_32, VectorEmbeddingKind.FOOD_128];

function runEmbeddingScript(kind: VectorEmbeddingKind): Promise<void> {
    return new Promise((resolve, reject) => {
        const proc = spawn("python3", [SCRIPT_PATHS[kind], "--once"]);
        proc.stdout.on("data", (d) => console.log(`[VECTOR:${kind}]`, d.toString().trim()));
        proc.stderr.on("data", (d) => console.error(`[VECTOR:${kind}]`, d.toString().trim()));
        proc.on("close", (code) => {
            if (code === 0) resolve();
            else reject(new Error(`[VECTOR:${kind}] script exited with code ${code}`));
        });
    });
}

export async function registerVectorEmbeddingWorker() {
    const boss = await getBoss();

    // every hour
    await boss.schedule(
        Queues.VECTOR_EMBEDDING_USER_UPDATE,
        "0 * * * *",
        {},
        { tz: "UTC" },
    );

    // every day at 1am UTC
    await boss.schedule(
        Queues.VECTOR_EMBEDDING_FOOD_UPDATE,
        "0 1 * * *",
        {},
        { tz: "UTC" },
    );

    await boss.work(
        Queues.VECTOR_EMBEDDING_USER_UPDATE,
        async () => {
            console.log("[VECTOR] Starting user embedding update");
            for (const kind of USER_KINDS) {
                await runEmbeddingScript(kind);
            }
            console.log("[VECTOR] User embedding update complete");
        },
    );

    await boss.work(
        Queues.VECTOR_EMBEDDING_FOOD_UPDATE,
        async () => {
            console.log("[VECTOR] Starting food embedding update");
            for (const kind of FOOD_KINDS) {
                await runEmbeddingScript(kind);
            }
            console.log("[VECTOR] Food embedding update complete");
        },
    );
}