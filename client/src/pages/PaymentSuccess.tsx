import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function PaymentSuccess() {
  const searchStr = useSearch();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(searchStr);
  const txId = Number(params.get("txId")) || 0;
  const [status, setStatus] = useState<"verifying" | "success" | "failed">("verifying");
  const [planName, setPlanName] = useState("");

  const verify = trpc.payment.verifyAfterRedirect.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        setPlanName(data?.plan?.name || "");
        setStatus("success");
      } else {
        setStatus("failed");
      }
    },
    onError: () => setStatus("failed"),
  });

  useEffect(() => {
    if (txId) verify.mutate({ transactionId: txId });
    else setStatus("failed");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txId]);

  if (status === "verifying") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
        <Card className="w-full max-w-md mx-4 glass border-white/10">
          <CardContent className="py-12 text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin text-[#8B5CF6] mx-auto" />
            <p className="text-lg font-medium text-[#f2f2f7]">Vérification du paiement…</p>
            <p className="text-sm text-muted-foreground">Merci de patienter, ne fermez pas cette page.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
        <Card className="w-full max-w-md mx-4 glass border-[#FF2D6B]/20">
          <CardContent className="py-12 text-center space-y-4">
            <CheckCircle className="h-16 w-16 text-[#FF2D6B] mx-auto" />
            <h1 className="text-2xl font-bold text-[#FF2D6B]">Paiement confirmé !</h1>
            {planName && (
              <p className="text-muted-foreground">
                Votre abonnement <strong className="text-[#f2f2f7]">{planName}</strong> est maintenant actif.
              </p>
            )}
            <p className="text-sm text-muted-foreground">Un email de confirmation vous a été envoyé.</p>
            <Button
              className="w-full btn-grad mt-4"
              onClick={() => setLocation("/partner/dashboard")}
            >
              Accéder à mon tableau de bord
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
      <Card className="w-full max-w-md mx-4 glass border-red-500/20">
        <CardContent className="py-12 text-center space-y-4">
          <XCircle className="h-16 w-16 text-red-500 mx-auto" />
          <h1 className="text-2xl font-bold text-red-400">Paiement non abouti</h1>
          <p className="text-muted-foreground">Le paiement n'a pas pu être confirmé. Vous n'avez pas été débité.</p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" className="flex-1 border-white/10" onClick={() => setLocation("/partner/dashboard")}>
              Réessayer
            </Button>
            <Button variant="outline" className="flex-1 border-white/10" onClick={() => setLocation("/partner/dashboard")}>
              Tableau de bord
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
