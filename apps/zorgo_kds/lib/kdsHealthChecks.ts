import type { HealthSnapshot, KdsChecks } from '@zorgo/universal/log';
import DeviceStore from '@zorgo/universal/store/DeviceStore';
import OrderStore from '@zorgo/universal/store/OrderStore';

export async function collectKdsHealth(): Promise<HealthSnapshot> {
	const { status } = DeviceStore.getState();
	const { orderListenerSubscribeStatus } = OrderStore.getState();

	const checks: KdsChecks = {
		authenticated: { healthy: status === 'authenticated' },
		order_listener: { healthy: orderListenerSubscribeStatus === 'SUBSCRIBED' },
		battery_healthy: { healthy: true },
	};

	return { platform: 'kitchen_display', checks };
}
