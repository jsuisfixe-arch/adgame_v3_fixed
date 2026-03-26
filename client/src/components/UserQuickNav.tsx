import { useLocation } from "wouter";
import { LayoutGrid, Gamepad2, Tag, MapPin, Trophy, Coins } from "lucide-react";

export function UserQuickNav() {
  const [location, setLocation] = useLocation();

  const quickNav = [
    { icon: LayoutGrid, label: "Accueil", path: "/dashboard" },
    { icon: Gamepad2, label: "Jeux", path: "/wheel" },
    { icon: Tag, label: "Promos", path: "/promotions" },
    { icon: MapPin, label: "Carte", path: "/partners" },
    { icon: Trophy, label: "Gains", path: "/rewards" },
    { icon: Coins, label: "Boutique", path: "/shop" },
  ];

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-4 no-scrollbar -mx-1 px-1 mb-4">
      {quickNav.map((item) => (
        <button
          key={item.path}
          onClick={() => setLocation(item.path)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl whitespace-nowrap transition-all border ${
            location === item.path
            ? "bg-[#FF2D6B]/10 border-[#FF2D6B]/20 text-[#FF2D6B]" 
            : "bg-white/[.03] border-white/[.05] text-[#6b6b8a] hover:bg-white/[.07]"
          }`}
        >
          <item.icon className="h-4 w-4" />
          <span className="text-xs font-bold">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
