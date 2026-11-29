import { siteIcon } from "./site-icon.tsx";

// L'icône d'onglet du site (doc Next.js 16, « favicon, icon, and apple-icon »).
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
	return siteIcon(size);
}
