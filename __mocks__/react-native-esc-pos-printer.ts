// ponytail: hardware SDK boundary stub — tests inject fake Printer objects directly,
// so real behavior here is never exercised, only module-load safety.
export class Printer {}
export const PrintersDiscovery = {
	start: async () => {},
	stop: async () => {},
};
