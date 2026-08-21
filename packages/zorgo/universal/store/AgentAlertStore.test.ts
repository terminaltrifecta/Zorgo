import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../utils/supabase", () => ({ supabase: { channel: vi.fn(), removeChannel: vi.fn() } }));

import AgentAlertStore from "./AgentAlertStore";
import { registerTokenProvider } from "../utils/api";
import { API_BASE_URL } from "../constants";

const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }) as never);

beforeEach(() => {
	fetchMock.mockClear();
	globalThis.fetch = fetchMock as never;
	registerTokenProvider(async () => "session-jwt");
	AgentAlertStore.setState({
		alerts: [{ id: "a1", status: "pending" }] as never,
	});
});

// Both calls go through the gateway, which 401s any request without a bearer
// token and only routes /agent/* to the agent service.
describe("alert mutations", () => {
	it("dismisses with the session token on the agent-prefixed path", async () => {
		await AgentAlertStore.getState().dismiss("a1", "not relevant");

		const [url, init] = fetchMock.mock.calls[0] as never as [string, RequestInit];
		expect(url).toBe(`${API_BASE_URL}/agent/alerts/a1/dismiss`);
		expect((init.headers as Record<string, string>).Authorization).toBe("Bearer session-jwt");
		expect(AgentAlertStore.getState().alerts[0]!.status).toBe("dismissed");
	});

	it("responds with the session token on the agent-prefixed path", async () => {
		await AgentAlertStore.getState().respond("a1", "confirm" as never);

		const [url, init] = fetchMock.mock.calls[0] as never as [string, RequestInit];
		expect(url).toBe(`${API_BASE_URL}/agent/alerts/a1/respond`);
		expect((init.headers as Record<string, string>).Authorization).toBe("Bearer session-jwt");
	});

	it("surfaces the gateway error instead of marking the alert dismissed", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			json: async () => ({ error: "Unauthorized" }),
		} as never);

		await expect(AgentAlertStore.getState().dismiss("a1")).rejects.toThrow("Unauthorized");
		expect(AgentAlertStore.getState().alerts[0]!.status).toBe("pending");
	});
});
