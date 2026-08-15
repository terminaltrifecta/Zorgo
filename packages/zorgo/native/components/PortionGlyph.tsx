import React from "react";
import { Text } from "react-native";
import Svg, { Path } from "react-native-svg";

import {
	parsePortion,
	portionGlyph,
	radialSectionPath,
} from "../../universal/utils/portionUtils";
import type { PortionScheme } from "../../universal/schemas";

interface PortionGlyphProps {
	/** `"<index>/<divisions>"`, or null/absent for the whole item. */
	portion?: string | null;
	scheme?: Pick<PortionScheme, "geometry"> | null;
	size?: number;
	color?: string;
}

/**
 * The section a selection covers, drawn solid — for the POS summary and the
 * printed receipt, which are rasterized by ViewShot and so can carry a real
 * shape. Covered sections fill; the rest are outlined. Solid rather than shaded
 * because the receipt prints 1-bit at ~30mm, where an opacity fill is a smudge.
 *
 * ponytail: radial only. Every scheme in the data is radial; grid/linear/count
 * fall through to the unicode glyph, which covers halves. Draw them here when a
 * franchise actually has one.
 */
export function PortionGlyph({
	portion,
	scheme,
	size = 14,
	color = "black",
}: PortionGlyphProps) {
	if (!scheme) return null;

	if (scheme.geometry !== "radial") {
		const glyph = portionGlyph(portion, scheme.geometry);
		return glyph ? (
			<Text style={{ fontSize: size, color, lineHeight: size * 1.2 }}>{glyph}</Text>
		) : null;
	}

	const { index, divisions } = portion
		? parsePortion(portion)
		: { index: 1, divisions: 1 };

	return (
		<Svg width={size} height={size} viewBox="0 0 100 100">
			{Array.from({ length: divisions }, (_, i) => {
				const section = i + 1;
				const filled = section === index;
				return (
					<Path
						key={section}
						d={radialSectionPath(section, divisions)}
						fill={filled ? color : "none"}
						stroke={color}
						strokeWidth={6}
					/>
				);
			})}
		</Svg>
	);
}

export default PortionGlyph;
