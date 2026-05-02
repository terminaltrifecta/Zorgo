import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, View, useWindowDimensions } from "react-native";
import { SessionStore } from "@zorgo/native/store";
import { EMPLOYEE_PHONE_EXISTS_ERROR } from "@zorgo/native/store/SessionStore";
import { LocationStore } from "@zorgo/universal/store";
import {
	EmployeeNewUserForm,
	EmployeePinKeypad,
	KeyboardAwareScreen,
} from "./EmployeeInputComponents";

const IDLE_TIMEOUT_MS = 10 * 1000;
const IDLE_PIN_LENGTH = 4;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[A-Za-z][A-Za-z' -]*$/;
const US_PHONE_DIGIT_LENGTH = 10;

function stripWhitespace(value: string) {
	return value.replace(/\s+/g, "");
}

function normalizeEmailInput(value: string) {
	return stripWhitespace(value).toLowerCase();
}

function normalizeNameInput(value: string) {
	return value.replace(/[^A-Za-z' -]/g, "").replace(/\s{2,}/g, " ");
}

function getPhoneDigits(value: string) {
	return value.replace(/\D/g, "").slice(0, US_PHONE_DIGIT_LENGTH);
}

function normalizeStoredPhoneNumber(value: string | number) {
	return String(value).replace(/\D/g, "");
}

function formatUSPhoneNumber(value: string) {
	const digits = getPhoneDigits(value);

	if (digits.length <= 3) {
		return digits;
	}
	if (digits.length <= 6) {
		return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
	}

	return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function IdleTimer({ children, disabled }: { children: ReactNode, disabled?: boolean }) {

	disabled = disabled ?? false; // default to false if not provided

	const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const { height } = useWindowDimensions();
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const franchiseId = selectedLocation?.franchise_id;
	const employees = SessionStore((state) => state.employees);
	const fetchEmployeesForFranchise = SessionStore(
		(state) => state.fetchEmployeesForFranchise,
	);
	const upsertEmployee = SessionStore((state) => state.upsertEmployee);
	const [isIdle, setIsIdle] = useState(false);
	const [mode, setMode] = useState<"login" | "new-user" | "create-pin">("login");
	const [pendingUser, setPendingUser] = useState<{
		firstName: string;
		lastName: string;
		displayName: string;
		email: string;
		phoneNumber: string;
	} | null>(null);
	const [createPinStep, setCreatePinStep] = useState<"create" | "confirm">("create");
	const [firstPinEntry, setFirstPinEntry] = useState("");
	const [keypadKey, setKeypadKey] = useState(0);
	const [message, setMessage] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [displayName, setDisplayName] = useState("");
	const [email, setEmail] = useState("");
	const [phoneNumber, setPhoneNumber] = useState("");
	const [formError, setFormError] = useState("");
	const [keyboardHeight, setKeyboardHeight] = useState(0);

	const resetIdleTimer = useCallback(() => {
		if (idleTimerRef.current) {
			clearTimeout(idleTimerRef.current);
		}

		setIsIdle(false);
		idleTimerRef.current = setTimeout(() => {
			setIsIdle(true);
		}, IDLE_TIMEOUT_MS);
	}, []);

	const handleUserActivityCapture = useCallback(() => {
		if (isIdle) {
			return false;
		}

		resetIdleTimer();
		return false;
	}, [isIdle, resetIdleTimer]);

	useEffect(() => {
		resetIdleTimer();

		return () => {
			if (idleTimerRef.current) {
				clearTimeout(idleTimerRef.current);
			}
		};
	}, [resetIdleTimer]);

	useEffect(() => {
		const showSubscription = Keyboard.addListener("keyboardDidShow", (event) => {
			setKeyboardHeight(event.endCoordinates.height);
		});
		const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
			setKeyboardHeight(0);
		});

		return () => {
			showSubscription.remove();
			hideSubscription.remove();
		};
	}, []);

	const resetKeypad = useCallback(() => {
		setKeypadKey((currentKey) => currentKey + 1);
	}, []);

	const resetNewUserForm = useCallback(() => {
		setFirstName("");
		setLastName("");
		setDisplayName("");
		setEmail("");
		setPhoneNumber("");
		setFormError("");
	}, []);

	const resetEmployeeCreationFlow = useCallback(() => {
		setPendingUser(null);
		setCreatePinStep("create");
		setFirstPinEntry("");
		setMessage("");
		setMode("login");
		resetNewUserForm();
		resetKeypad();
	}, [resetKeypad, resetNewUserForm]);

	useEffect(() => {
		if (!isIdle) {
			return;
		}

		SessionStore.getState().clearActiveEmployee();

		if (!franchiseId) {
			setMessage("No franchise selected");
			return;
		}

		fetchEmployeesForFranchise(franchiseId).catch((error) => {
			console.error("[IdleTimer] Failed to fetch employees:", error);
			setMessage("Could not load employees");
		});
	}, [fetchEmployeesForFranchise, franchiseId, isIdle]);

	const handleLoginPin = useCallback(
		(pin: string) => {
			setMessage("");
			const matchingEmployee = employees.find(
				(employee) => Number(employee.pin) === Number(pin),
			);

			if (matchingEmployee) {
				SessionStore.getState().setActiveEmployee(matchingEmployee);
				resetIdleTimer();
				return;
			}

			setMessage("PIN not recognized");
			resetKeypad();
		},
		[employees, resetIdleTimer, resetKeypad],
	);

	const handleNewUser = useCallback(() => {
		setMessage("");
		setFormError("");
		setPendingUser(null);
		setCreatePinStep("create");
		setFirstPinEntry("");
		resetNewUserForm();
		resetKeypad();
		setMode("new-user");
	}, [resetKeypad, resetNewUserForm]);

	const handleCancelNewUser = useCallback(() => {
		resetEmployeeCreationFlow();
	}, [resetEmployeeCreationFlow]);

	const handleEmailChange = useCallback((value: string) => {
		setEmail(normalizeEmailInput(value));
		setFormError("");
	}, []);

	const handleFirstNameChange = useCallback((value: string) => {
		setFirstName(normalizeNameInput(value));
		setFormError("");
	}, []);

	const handleLastNameChange = useCallback((value: string) => {
		setLastName(normalizeNameInput(value));
		setFormError("");
	}, []);

	const handleDisplayNameChange = useCallback((value: string) => {
		setDisplayName(normalizeNameInput(value));
		setFormError("");
	}, []);

	const handlePhoneNumberChange = useCallback((value: string) => {
		setPhoneNumber(formatUSPhoneNumber(value));
		setFormError("");
	}, []);

	const handleSetPin = useCallback(() => {
		setMessage("");
		const normalizedEmail = normalizeEmailInput(email);
		const phoneDigits = getPhoneDigits(phoneNumber);

		if (!firstName.trim() || !lastName.trim() || !displayName.trim() || !normalizedEmail || !phoneDigits) {
			setFormError("All fields are required");
			return;
		}
		if (!EMAIL_REGEX.test(normalizedEmail)) {
			setFormError("Enter a valid email address");
			return;
		}
		if (
			!NAME_REGEX.test(firstName.trim()) ||
			!NAME_REGEX.test(lastName.trim()) ||
			!NAME_REGEX.test(displayName.trim())
		) {
			setFormError("Names can only use letters, spaces, apostrophes, and hyphens");
			return;
		}
		if (phoneDigits.length !== US_PHONE_DIGIT_LENGTH) {
			setFormError("Enter a 10 digit phone number");
			return;
		}

		const duplicateEmployee = employees.find((employee) => {
			if (franchiseId && Number(employee.franchise_id) !== Number(franchiseId)) {
				return false;
			}

			return (
				normalizeEmailInput(employee.email) === normalizedEmail ||
				normalizeStoredPhoneNumber(employee.phone_number) === phoneDigits
			);
		});

		if (duplicateEmployee) {
			setFormError("That phone number or email already exists. Please sign in.");
			return;
		}

		setPendingUser({
			firstName: firstName.trim(),
			lastName: lastName.trim(),
			displayName: displayName.trim(),
			email: normalizedEmail,
			phoneNumber: phoneDigits,
		});
		setCreatePinStep("create");
		setFirstPinEntry("");
		setMessage("Set PIN");
		setMode("create-pin");
		resetKeypad();
	}, [displayName, email, employees, firstName, franchiseId, lastName, phoneNumber, resetKeypad]);

	const handleCreatePinEntry = useCallback(
		async (pin: string) => {
			setMessage("");

			if (createPinStep === "create") {
				setFirstPinEntry(pin);
				setCreatePinStep("confirm");
				setMessage("Enter PIN again");
				resetKeypad();
				return;
			}

			if (!pendingUser) {
				setMode("new-user");
				return;
			}

			if (pin !== firstPinEntry) {
				setFirstPinEntry("");
				setCreatePinStep("create");
				setMessage("PINs did not match. Set PIN again");
				resetKeypad();
				return;
			}

			try {
				const savedEmployee = await upsertEmployee({
					...pendingUser,
					pin,
					franchiseId: franchiseId ?? 0,
				});
				SessionStore.getState().setActiveEmployee(savedEmployee);
				setPendingUser(null);
				setCreatePinStep("create");
				setFirstPinEntry("");
				setMessage("");
				setMode("login");
				resetNewUserForm();
				resetKeypad();
				resetIdleTimer();
			} catch (error) {
				console.error("[IdleTimer] Failed to save employee:", error);
				const phoneExists =
					error instanceof Error && error.message === EMPLOYEE_PHONE_EXISTS_ERROR;
				setFirstPinEntry("");
				setCreatePinStep("create");
				if (phoneExists) {
					resetEmployeeCreationFlow();
					setMessage("Phone number already exists. Please sign in.");
				} else {
					setMessage("Could not save employee. Try again");
					resetKeypad();
				}
			}
		},
		[
			createPinStep,
			firstPinEntry,
			pendingUser,
			franchiseId,
			resetEmployeeCreationFlow,
			resetIdleTimer,
			resetKeypad,
			resetNewUserForm,
			upsertEmployee,
		],
	);

	const isCreatePinMode = mode === "create-pin";
	const keypadTitle = isCreatePinMode ? message || "Set PIN" : "Enter PIN";
	const keypadMessage = !isCreatePinMode ? message : undefined;
	const handlePinSubmit = isCreatePinMode ? handleCreatePinEntry : handleLoginPin;

	return (
		<View
			className="flex-1"
			onStartShouldSetResponderCapture={handleUserActivityCapture}
		>
			{children}
			{isIdle && !disabled && (
				<View
					className="absolute inset-0 z-[10000] items-center justify-center bg-darkerBg"
					style={{ elevation: 1000 }}
				>
					{mode === "new-user" ? (
						<KeyboardAwareScreen
							spaceHeight={keyboardHeight}
							centerWhenKeyboardHidden={false}
							keyboardPaddingBottom={32}
							restingPaddingBottom={48}
							applyKeyboardInset={false}
						>
							<EmployeeNewUserForm
								firstName={firstName}
								lastName={lastName}
								displayName={displayName}
								email={email}
								phoneNumber={phoneNumber}
								error={formError}
								onFirstNameChange={handleFirstNameChange}
								onLastNameChange={handleLastNameChange}
								onDisplayNameChange={handleDisplayNameChange}
								onEmailChange={handleEmailChange}
								onPhoneNumberChange={handlePhoneNumberChange}
								onCancel={handleCancelNewUser}
								onSetPin={handleSetPin}
							/>
						</KeyboardAwareScreen>
					) : (
						<EmployeePinKeypad
							title={keypadTitle}
							message={keypadMessage}
							keypadKey={`${mode}-${createPinStep}-${keypadKey}`}
							maxLength={IDLE_PIN_LENGTH}
							showNewUserButton={!isCreatePinMode}
							onPinSubmit={handlePinSubmit}
							onNewUser={handleNewUser}
							onQuit={isCreatePinMode ? resetEmployeeCreationFlow : undefined}
						/>
					)}
				</View>
			)}
		</View>
	);
}
