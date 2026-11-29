import { siteIcon } from "./site-icon.tsx";

// L'icône du site sur l'écran d'accueil d'un iPhone (doc Next.js 16, « favicon, icon, and
// apple-icon »).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
	return siteIcon(size);
}
