import type { DiagnosticCommandType } from "../diagnosticSchemas";

export interface DiagnosticEventContext {
	diagnostic_run_id: string;
	diagnostic_command_id: string;
	device_id?: string;
	command_type?: DiagnosticCommandType;
}
