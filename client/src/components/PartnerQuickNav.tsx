import { useLocation } from "wouter";
import { LayoutGrid, Calendar, Tv, Gamepad2, Bot, Gift } from "lucide-react";

export function PartnerQuickNav() {
  const [location, setLocation] = useLocation();

  const quickNav = [
    { icon: LayoutGrid, label: "Dashboard", path: "/partner/dashboard" },
    { icon: Calendar, label: "Réservations", path: "/reservations" },
    { icon: Tv, label: "Studio Pub", path: "/ads" },
    { icon: Gamepad2, label: "Mes Jeux", path: "/advertiser/games/new" },
    { icon: Bot, label: "Social AI", path: "/advertiser/social" },
    { icon: Gift, label: "Remises", path: "/partner/rewards" },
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
