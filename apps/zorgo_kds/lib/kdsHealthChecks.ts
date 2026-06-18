// Periodic health checks emitted on each KDS heartbeat (analogue of collectPosHealthChecks).

import { buildHealthCheckEvent, type DeviceHealthCheckEventContent } from '@zorgo/universal/deviceHealth';
import { POS_CHECKS, type PosCheckKey } from '@zorgo/universal/posHealthChecks';
import OrderStore from '@zorgo/universal/store/OrderStore';
import LocationStore from '@zorgo/universal/store/LocationStore';
import useKdsDeviceStore from '@/store/kdsDeviceStore';

export function collectKdsHealthChecks(): DeviceHealthCheckEventContent[] {
	const check = (key: PosCheckKey, ok: boolean, failureReason: string) =>
		buildHealthCheckEvent(key, POS_CHECKS[key], ok, failureReason);

	const boot = useKdsDeviceStore.getState();

	return [
		check('device_verified', boot.status === 'authenticated' && Boolean(boot.device), 'Device is not verified'),
		check('session_authenticated', Boolean(boot.user), 'Not authenticated'),
		check('location_selected', Boolean(LocationStore.getState().selectedLocation), 'No location selected'),
		check('order_listener_active', Boolean(OrderStore.getState().channel), 'Order listener not active'),
	];
}
