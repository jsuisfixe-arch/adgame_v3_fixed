/**
 * AdCoinBadge — Badge "Partenaire AdCoin" affiché sur les profils
 * et cartes des partenaires qui adhèrent au programme.
 *
 * Variantes :
 *  - "icon"   → petit badge compact (pour avatar/carte)
 *  - "pill"   → badge pill horizontal (pour listes)
 *  - "banner" → bandeau pleine largeur (pour page profil)
 */

interface AdCoinBadgeProps {
  variant?: "icon" | "pill" | "banner";
  className?: string;
}

export function AdCoinBadge({ variant = "pill", className = "" }: AdCoinBadgeProps) {

  if (variant === "icon") {
    return (
      <span
        title="Partenaire AdCoin — accepte les points en remise"
        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-sm shadow-lg ${className}`}
        style={{
          background: "linear-gradient(135deg,#FFE033,#FF8C00)",
          boxShadow: "0 2px 8px rgba(255,224,51,.5)",
          border: "2px solid rgba(255,255,255,.3)",
        }}
      >
        🪙
      </span>
    );
  }

  if (variant === "pill") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-1 rounded-full ${className}`}
        style={{
          background: "linear-gradient(90deg,rgba(255,224,51,.2),rgba(255,140,0,.15))",
          border: "1px solid rgba(255,224,51,.4)",
          color: "#FFE033",
        }}
      >
        🪙 <span>Partenaire AdCoin</span>
      </span>
    );
  }

  // banner
  return (
    <div
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl ${className}`}
      style={{
        background: "linear-gradient(90deg,rgba(255,224,51,.1),rgba(255,140,0,.07))",
        border: "1px solid rgba(255,224,51,.3)",
      }}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
        style={{
          background: "linear-gradient(135deg,#FFE033,#FF8C00)",
          boxShadow: "0 4px 16px rgba(255,224,51,.4)",
        }}
      >
        🪙
      </div>
      <div>
        <p className="text-sm font-black text-[#FFE033]" style={{ fontFamily: "'Syne',sans-serif" }}>
          Partenaire AdCoin ✓
        </p>
        <p className="text-[11px] text-muted-foreground">
          Ce commerce accepte vos AdCoins en remise directe
        </p>
      </div>
    </div>
  );
}

export default AdCoinBadge;
