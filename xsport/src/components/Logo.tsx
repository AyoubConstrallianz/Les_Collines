// Logo XSPORT : le X (trait citron devant, trait clair derrière) et le mot « SPORT ».
// Les couleurs suivent le thème via --logo-fg et --logo-bg.

export function XMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <polygon points="68,10 90,10 32,90 10,90" fill="var(--logo-fg)" />
      <polygon points="10,10 32,10 90,90 68,90" fill="#D9E519" stroke="var(--logo-bg)" strokeWidth="7" paintOrder="stroke" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 398 100" role="img" aria-label="XSPORT" direction="ltr">
      <polygon points="68,10 90,10 32,90 10,90" fill="var(--logo-fg)" />
      <polygon points="10,10 32,10 90,90 68,90" fill="#D9E519" stroke="var(--logo-bg)" strokeWidth="7" paintOrder="stroke" />
      <text
        x="106" y="90" direction="ltr" textAnchor="start"
        fontFamily="'Barlow Condensed','Arial Narrow',Arial,sans-serif"
        fontWeight={800} fontSize={114} textLength={286} lengthAdjust="spacingAndGlyphs"
        fill="var(--logo-fg)"
      >SPORT</text>
    </svg>
  );
}

export function Signature() {
  return (
    <div className="signature" dir="ltr">
      <span className="by">by</span>
      <span className="lc">lesCollines</span>
      <span className="fit">Fitness</span>
    </div>
  );
}

export function Splash() {
  return (
    <div className="splash" aria-busy="true">
      <Wordmark className="splash-logo" />
      <Signature />
      <div className="splash-bar" />
    </div>
  );
}
