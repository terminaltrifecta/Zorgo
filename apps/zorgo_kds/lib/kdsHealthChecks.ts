import type { HealthSnapshot, KdsChecks } from '@zorgo/universal/log';
import DeviceStore from '@zorgo/universal/store/DeviceStore';
import OrderStore from '@zorgo/universal/store/OrderStore';

export async function collectKdsHealth(): Promise<HealthSnapshot> {
	const { status } = DeviceStore.getState();
	const { orderListenerSubscribeStatus, location_id } = OrderStore.getState();

	const checks: KdsChecks = {
		authenticated: { healthy: status === 'authenticated' },
		// ponytail: null location_id means start() hasn't been called yet — not a listener failure
		order_listener: { healthy: location_id == null || orderListenerSubscribeStatus === 'SUBSCRIBED' },
		battery_healthy: { healthy: true },
	};

	return { platform: 'kitchen_display', checks };
}
