import { useLocation } from "wouter";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function PaymentFailed() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
      <Card className="w-full max-w-md mx-4 glass border-red-500/20">
        <CardContent className="py-12 text-center space-y-4">
          <XCircle className="h-16 w-16 text-red-500 mx-auto" />
          <h1 className="text-2xl font-bold text-red-400">Paiement annulé</h1>
          <p className="text-muted-foreground">
            Vous avez annulé le paiement ou une erreur s'est produite. Vous n'avez pas été débité.
          </p>
          <div className="flex gap-3 mt-4">
            <Button
              className="flex-1 btn-grad"
              onClick={() => setLocation("/advertiser/subscriptions")}
            >
              Réessayer
            </Button>
            <Button
              variant="outline"
              className="flex-1 border-white/10"
              onClick={() => setLocation("/partner/dashboard")}
            >
              Tableau de bord
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Besoin d'aide ?{" "}
            <a href="mailto:support@adgame.tn" className="underline text-[#FF2D6B]">
              support@adgame.tn
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
