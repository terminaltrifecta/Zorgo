"use client";

import { useState, useEffect } from "react";
import { Button, Input } from "@headlessui/react";
import { Pencil, Plus, MapPin, Clock, Building2, Power, Palette } from "lucide-react";
import { AuthStore, FranchiseStore, LocationStore, FranchiseDesignStore, getLocationDisplayName } from "@zorgo";
import { openLocationModal, openNewLocationModal } from "@/components/ModalMounter";
import { ColorPicker } from "@/components/ui/color-picker";

export default function FranchisePage() {
	const user = AuthStore((state) => state.user);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
	const franchiseId = LocationStore((state) => state.franchiseId);

	const franchise = FranchiseStore((state) => state.franchise);
	const franchiseLoading = FranchiseStore((state) => state.loading);
	const fetchFranchise = FranchiseStore((state) => state.fetchFranchise);
	const updateFranchise = FranchiseStore((state) => state.updateFranchise);

	const locations = LocationStore((state) => state.locations);
	const getLocationsByFranchise = LocationStore(
		(state) => state.getLocationsByFranchise
	);

	const fetchDesignForFranchise = FranchiseDesignStore((state) => state.fetchDesignForFranchise);
	const updateDesign = FranchiseDesignStore((state) => state.updateDesign);
	const getDesign = FranchiseDesignStore((state) => state.getDesign);

	// Local state for editing
	const [franchiseName, setFranchiseName] = useState("");
	const [primaryColor, setPrimaryColor] = useState("#6636BF");
	const [accentColor, setAccentColor] = useState("#9943E9");
	const [backgroundColor, setBackgroundColor] = useState("#FFFFFF");
	const [textColor, setTextColor] = useState("#1F2937");
	const [hasChanges, setHasChanges] = useState(false);
	const [saving, setSaving] = useState(false);
	const [designLoading, setDesignLoading] = useState(false);

	// Fetch franchise, design, and locations when franchiseId is available
	useEffect(() => {
		if (!franchiseId) return;
		setDesignLoading(true);
		Promise.all([
			fetchFranchise(franchiseId),
			fetchDesignForFranchise(franchiseId),
			getLocationsByFranchise(franchiseId),
		]).catch(console.error).finally(() => setDesignLoading(false));
	}, [franchiseId, fetchFranchise, fetchDesignForFranchise, getLocationsByFranchise]);

	// Sync local state with franchise and design data
	useEffect(() => {
		if (!franchise) return;
		setFranchiseName(franchise.name || "");
		const design = getDesign(franchiseId || 0);
		if (design) {
			setPrimaryColor(design.primary_color);
			setAccentColor(design.accent_color);
			setBackgroundColor(design.background_color);
			setTextColor(design.text_color);
		}
		setHasChanges(false);
	}, [franchise, franchiseId, getDesign]);

	// Check for changes
	useEffect(() => {
		if (!franchise) return;
		const design = getDesign(franchiseId || 0);
		const nameChanged = franchiseName !== (franchise.name || "");
		
		// Check if colors have changed from the loaded design OR from defaults if no design exists
		const colorsChanged = design ? (
			primaryColor !== design.primary_color ||
			accentColor !== design.accent_color ||
			backgroundColor !== design.background_color ||
			textColor !== design.text_color
		) : (
			// If no design exists, check against default values
			primaryColor !== "#6636BF" ||
			accentColor !== "#9943E9" ||
			backgroundColor !== "#FFFFFF" ||
			textColor !== "#1F2937"
		);
		
		setHasChanges(nameChanged || colorsChanged);
	}, [franchise, franchiseName, primaryColor, accentColor, backgroundColor, textColor, franchiseId, getDesign]);

	const handleSave = async () => {
		if (!hasChanges || !franchiseId) return;
		setSaving(true);
		try {
			// Update franchise name if changed
			if (franchiseName !== (franchise?.name || "")) {
				await updateFranchise({ name: franchiseName });
			}
			
			// Update design colors
			await updateDesign(franchiseId, {
				primary_color: primaryColor,
				accent_color: accentColor,
				background_color: backgroundColor,
				text_color: textColor,
			});

			// Refetch to update store and reset hasChanges
			await fetchFranchise(franchiseId);
			await fetchDesignForFranchise(franchiseId);
		} catch (error) {
			console.error("Error saving franchise:", error);
		} finally {
			setSaving(false);
		}
	};

	if (!user) {
		return (
			<div className="min-h-screen flex flex-col items-center justify-center gap-4">
				<p className="text-gray-600">Please log in to manage your franchise.</p>
				<Button
					onClick={() => signInWithGoogle()}
					className="p-4 bg-zirple-200 text-white rounded-lg hover:bg-zirple-300"
				>
					Log in
				</Button>
			</div>
		);
	}

	if (franchiseLoading && !franchise) {
		return (
			<div className="min-h-screen flex items-center justify-center">
				<div className="animate-pulse text-gray-500">Loading franchise...</div>
			</div>
		);
	}

	// Render even if franchise hasn't loaded yet (locations can still be shown)
	return (
		<div className="w-full min-h-screen flex flex-col gap-8">
			{/* Header */}
			<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
				<div className="flex items-center gap-4">
					<Building2 className="w-10 h-10 text-zirple-300" />
					<h1 className="text-3xl sm:text-4xl font-black">Franchise Settings</h1>
				</div>
				{franchise && (
					<Button
						onClick={handleSave}
						disabled={!hasChanges || saving}
						className={`w-full md:w-auto px-6 py-3 rounded-lg font-medium transition ${
							hasChanges && !saving
								? "bg-zirple-300 text-white hover:bg-zirple-200"
								: "bg-gray-200 text-gray-400 cursor-not-allowed"
						}`}
					>
						{saving ? "Saving..." : "Save Changes"}
					</Button>
				)}
			</div>

			{/* Franchise Name */}
			{franchise && (
				<section className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100">
					<h2 className="text-xl font-bold mb-4">Franchise Information</h2>
					<div className="grid gap-4 max-w-md">
						<div className="flex flex-col gap-2">
							<label className="text-sm font-medium text-gray-700">
								Franchise Name
							</label>
							<Input
								type="text"
								value={franchiseName}
								onChange={(e) => setFranchiseName(e.target.value)}
								placeholder="Enter franchise name"
								className="px-4 py-3 rounded-lg border-2 border-gray-200 focus:outline-none focus:ring-2 focus:ring-zirple-300 focus:border-transparent"
							/>
						</div>
					</div>
				</section>
			)}

			{/* Brand Colors */}
			{franchise && (
				<section className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100">
					<div className="flex items-center gap-2 mb-4">
						<Palette className="w-5 h-5 text-zirple-300" />
						<h2 className="text-xl font-bold">Brand Colors</h2>
					</div>
					<p className="text-gray-600 text-sm mb-6">
						These colors will be used to style POS and Kiosk devices for all locations in this franchise.
					</p>

					{designLoading ? (
						<div className="text-gray-500 text-sm">Loading design...</div>
					) : (
						<>
							<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
								<ColorPicker
									label="Primary Color"
									value={primaryColor}
									onChange={setPrimaryColor}
								/>
								<ColorPicker
									label="Accent Color"
									value={accentColor}
									onChange={setAccentColor}
								/>
								<ColorPicker
									label="Background Color"
									value={backgroundColor}
									onChange={setBackgroundColor}
								/>
								<ColorPicker
									label="Text Color"
									value={textColor}
									onChange={setTextColor}
								/>
							</div>

							{/* Color Preview */}
							<div className="bg-gray-50 rounded-xl p-4">
								<h4 className="text-sm font-medium text-gray-700 mb-3">Preview</h4>
								<div
									className="rounded-lg p-4 border shadow-sm"
									style={{ backgroundColor }}
								>
									<div className="flex items-center gap-3 mb-3">
										<div
											className="w-10 h-10 rounded-lg flex items-center justify-center"
											style={{ backgroundColor: primaryColor }}
										>
											<Building2 className="w-5 h-5" style={{ color: backgroundColor }} />
										</div>
										<div>
											<h5 className="font-bold text-sm" style={{ color: textColor }}>
												{franchiseName || "Franchise Name"}
											</h5>
											<p className="text-xs opacity-70" style={{ color: textColor }}>
												Sample preview
											</p>
										</div>
									</div>
									<Button
										className="px-3 py-1.5 rounded-lg text-xs font-medium"
										style={{ backgroundColor: accentColor, color: backgroundColor }}
									>
										Sample Button
									</Button>
								</div>
							</div>
						</>
					)}
				</section>
			)}

			{/* Locations */}
			<section className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
					<div>
						<h2 className="text-xl font-bold">Locations</h2>
						<p className="text-gray-600 text-sm">
							Manage your restaurant locations and their settings.
						</p>
					</div>
					<Button
						onClick={() => franchiseId && openNewLocationModal(franchiseId)}
						className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-zirple-300 text-white rounded-lg hover:bg-zirple-200 transition"
					>
						<Plus className="w-5 h-5" />
						Add Location
					</Button>
				</div>

				{!locations || locations.length === 0 ? (
					<div className="text-center py-12 text-gray-500">
						<MapPin className="w-12 h-12 mx-auto mb-4 text-gray-300" />
						<p>No locations found for this franchise.</p>
						<Button
							onClick={() => franchiseId && openNewLocationModal(franchiseId)}
							className="mt-4 px-4 py-2 bg-zirple-300 text-white rounded-lg hover:bg-zirple-200 transition"
						>
							Add Your First Location
						</Button>
					</div>
				) : (
					<div className="grid gap-4">
						{locations.map((location) => {
							if (!location || !location.location_id) {
								console.warn("Invalid location:", location);
								return null;
							}
							return (
							<div
								key={location.location_id}
								className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition cursor-pointer"
								onClick={() => openLocationModal(location.location_id)}
							>
								<div className="flex items-center gap-4">
									<div className="w-12 h-12 rounded-lg bg-zirple-100 flex items-center justify-center">
										<MapPin className="w-6 h-6 text-zirple-300" />
									</div>
									<div>
										<h3 className="font-bold text-gray-800">
											{getLocationDisplayName(location)}
										</h3>
										{location.address && (
											<p className="text-sm text-gray-500">{location.address}</p>
										)}
									</div>
								</div>

								<div className="flex items-center gap-4 flex-wrap">
									{/* Status indicator */}
									<div
										className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm ${
											location.force_close
												? "bg-red-100 text-red-700"
												: "bg-green-100 text-green-700"
										}`}
									>
										<Power className="w-4 h-4" />
										{location.force_close ? "Closed" : "Open"}
									</div>

									<Button
										onClick={(e) => {
											e.stopPropagation();
											openLocationModal(location.location_id);
										}}
										className="p-2 text-gray-400 hover:text-zirple-300 hover:bg-white rounded-lg transition"
									>
										<Pencil className="w-5 h-5" />
									</Button>
								</div>
							</div>
							);
						})}
					</div>
				)}
			</section>
		</div>
	);
}

