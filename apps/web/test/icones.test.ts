import { expect, test } from "vitest";
import AppleIcon from "../app/apple-icon.tsx";
import Icon from "../app/icon.tsx";

// La signature d'un fichier PNG (spécification PNG, « PNG signature »).
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// La signature d'une image PNG et ses dimensions, que porte son premier bloc, `IHDR` : après la
// signature (8 octets), la longueur et le type du bloc (4 octets chacun), la largeur puis la
// hauteur (4 octets chacune).
async function pngOf(response: Response) {
	const bytes = new Uint8Array(await response.arrayBuffer());
	const view = new DataView(bytes.buffer);
	return {
		signature: [...bytes.subarray(0, 8)],
		width: view.getUint32(16),
		height: view.getUint32(20),
	};
}

test.each([
	["l'icône d'onglet", 32, Icon],
	["l'icône d'écran d'accueil (`apple-icon`)", 180, AppleIcon],
])("%s : une image PNG carrée de %i px", async (_, side, icon) => {
	expect(await pngOf(icon())).toEqual({
		signature: PNG_SIGNATURE,
		width: side,
		height: side,
	});
});
