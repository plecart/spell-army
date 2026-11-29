import { ImageResponse } from "next/og";

// Les couleurs claires de la direction artistique (§ 2) : fond, encre, accent.
const BACKGROUND = "#f3ead5";
const INK = "#17161c";
const ACCENT = "#b83b26";

/**
 * L'icône du site, en PNG de `size` (`icon.tsx`, `apple-icon.tsx`) : une tête de sorcier, un rond à
 * l'encre sous un chapeau pointu à l'accent cerné d'encre, sur un carré crème bordé d'encre. Ses
 * couleurs sont fixes : l'icône porte son propre fond, lisible sur un onglet clair comme sombre.
 */
export function siteIcon(size: { width: number; height: number }) {
	return new ImageResponse(
		// biome-ignore lint/a11y/noSvgWithoutTitle: le dessin d'une image PNG, rendu au serveur par `ImageResponse`, jamais un élément de la page.
		<svg viewBox="0 0 32 32" width={size.width} height={size.height}>
			<rect
				x="1"
				y="1"
				width="30"
				height="30"
				rx="5"
				fill={BACKGROUND}
				stroke={INK}
				strokeWidth="2"
			/>
			<circle cx="16" cy="22" r="5.5" fill={INK} />
			<g fill={ACCENT} stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
				<path d="M10 17.5 19.5 3.5 22 17.5Z" />
				<rect x="6.5" y="16.5" width="19" height="3" rx="1.5" />
			</g>
		</svg>,
		size,
	);
}
