import type { ReactNode } from "react";
import { instagramUrl, type SiteSettings } from "./site.ts";
import { ThemeToggle } from "./theme-toggle.tsx";

/**
 * Le cadre de chaque page du site : le bandeau bêta quand il est réglé (ADR 0004, « Bandeau
 * bêta »), l'en-tête, le même sur toute page — le logo, la banderole « SAISON 1 », le bouton de
 * thème —, la page, puis le pied, qui mène au compte Instagram quand il est réglé.
 */
export function SiteFrame({
	settings: { betaBanner, instagramHandle },
	children,
}: {
	settings: SiteSettings;
	children: ReactNode;
}) {
	return (
		<>
			{betaBanner && <p className="beta">BÊTA — version de test</p>}
			<header className="site-header">
				<a className="logo" href="/">
					SPELL ARMY
				</a>
				<p className="banderole">
					<span>SAISON 1</span>
				</p>
				<ThemeToggle />
			</header>
			{children}
			<footer className="site-footer">
				<a href="/informations">Informations</a>
				{instagramHandle && (
					<a
						className="glyph-link"
						href={instagramUrl(instagramHandle)}
						aria-label="Spell Army sur Instagram"
					>
						{/* Le glyphe d'Instagram, monochrome : carré arrondi, objectif, point. */}
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<rect x="3" y="3" width="18" height="18" rx="5" />
							<circle cx="12" cy="12" r="4" />
							<path d="M17.5 6.5h.01" />
						</svg>
					</a>
				)}
			</footer>
		</>
	);
}
